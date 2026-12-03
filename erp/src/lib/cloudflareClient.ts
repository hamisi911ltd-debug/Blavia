// Frontend client for the real Cloudflare backend (D1 + Worker, see
// cloudflare-migration/). Used only when VITE_BACKEND=cloudflare (see
// supabase.ts). Mirrors the same shape as mockSupabase.ts — `.from()`,
// `.auth`, `.rpc()`, `.functions.invoke()` — but every call is a fetch to
// the deployed Worker instead of an in-memory store, so the rest of the app
// doesn't need to know which backend it's talking to.

const SESSION_KEY = "speedmove_cf_session_v1";

function apiBase(): string {
  const base = import.meta.env.VITE_CLOUDFLARE_API_URL as string | undefined;
  if (!base) throw new Error("VITE_CLOUDFLARE_API_URL is not set");
  return base.replace(/\/$/, "");
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

function loadSession(): any {
  return readJSON(SESSION_KEY, null);
}
function saveSession(s: any) {
  if (s) writeJSON(SESSION_KEY, s);
  else localStorage.removeItem(SESSION_KEY);
}

async function apiFetch(path: string, init?: RequestInit): Promise<any> {
  const session = loadSession();
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(init?.headers as any) };
  if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
  const res = await fetch(`${apiBase()}${path}`, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

type AuthListener = (event: string, session: any) => void;
let listeners: AuthListener[] = [];
function notify(event: string, session: any) {
  listeners.forEach((l) => l(event, session));
}

export const cloudflareAuth = {
  async signUp({ email, password, options }: any) {
    const { res, body } = await apiFetch("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password, ...(options?.data ?? {}) }),
    });
    if (!res.ok) return { data: { user: null, session: null }, error: { message: body.error ?? "Sign up failed" } };
    // body.session is just {access_token} — attach the user so AuthContext's
    // onAuthStateChange listener (which reads session.user) actually sees it,
    // instead of always falling back to null and never recognizing sign-in.
    const signUpSession = { ...body.session, user: body.user };
    saveSession(signUpSession);
    notify("SIGNED_IN", signUpSession);
    return { data: { user: body.user, session: signUpSession }, error: null };
  },
  async signInWithPassword({ email, password }: any) {
    const { res, body } = await apiFetch("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    if (!res.ok) return { data: { user: null, session: null }, error: { message: body.error ?? "Invalid login credentials" } };
    const loginSession = { ...body.session, user: body.user };
    saveSession(loginSession);
    notify("SIGNED_IN", loginSession);
    return { data: { user: body.user, session: loginSession }, error: null };
  },
  async signOut() {
    saveSession(null);
    notify("SIGNED_OUT", null);
    return { error: null };
  },
  async setSession({ access_token, refresh_token }: { access_token: string; refresh_token?: string }) {
    const session = { access_token, refresh_token: refresh_token ?? access_token };
    saveSession(session);
    const { res, body } = await apiFetch("/auth/session");
    if (!res.ok || !body.user) return { data: { session: null, user: null }, error: { message: "Session not found" } };
    const full = { ...session, user: body.user };
    saveSession(full);
    notify("SIGNED_IN", full);
    return { data: { session: full, user: body.user }, error: null };
  },
  async getSession() {
    const session = loadSession();
    if (!session?.access_token) return { data: { session: null }, error: null };
    const { res, body } = await apiFetch("/auth/session");
    if (!res.ok || !body.user) {
      saveSession(null);
      return { data: { session: null }, error: null };
    }
    const full = { ...session, user: body.user };
    return { data: { session: full }, error: null };
  },
  async getUser() {
    const { data } = await this.getSession();
    return { data: { user: data.session?.user ?? null }, error: null };
  },
  async resend(_args: any) {
    return { error: null };
  },
  onAuthStateChange(cb: AuthListener) {
    listeners.push(cb);
    setTimeout(async () => {
      const { data } = await cloudflareAuth.getSession();
      cb("INITIAL_SESSION", data.session);
    }, 0);
    return {
      data: {
        subscription: {
          unsubscribe() {
            listeners = listeners.filter((l) => l !== cb);
          },
        },
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Query builder — mirrors mockSupabase.ts's QueryBuilder, forwards to /query
// ---------------------------------------------------------------------------

type Filter = { col: string; op: string; val: any };

class QueryBuilder implements PromiseLike<{ data: any; error: any; count?: number }> {
  private filters: Filter[] = [];
  private orGroups: Filter[][] = [];
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: any = null;
  private limitN?: number;
  private rangeVal?: [number, number];
  private wantsSingle = false;
  private wantsMaybeSingle = false;
  private wantsCount = false;
  private headOnly = false;

  constructor(private table: string) {}

  select(_cols?: string, opts?: { count?: "exact"; head?: boolean }) {
    if (opts?.count) this.wantsCount = true;
    if (opts?.head) this.headOnly = true;
    return this;
  }
  insert(payload: any) { this.op = "insert"; this.payload = payload; return this; }
  update(payload: any) { this.op = "update"; this.payload = payload; return this; }
  upsert(payload: any) { this.op = "upsert"; this.payload = payload; return this; }
  delete() { this.op = "delete"; return this; }

  eq(col: string, val: any) { this.filters.push({ col, op: "eq", val }); return this; }
  neq(col: string, val: any) { this.filters.push({ col, op: "neq", val }); return this; }
  gt(col: string, val: any) { this.filters.push({ col, op: "gt", val }); return this; }
  gte(col: string, val: any) { this.filters.push({ col, op: "gte", val }); return this; }
  lt(col: string, val: any) { this.filters.push({ col, op: "lt", val }); return this; }
  lte(col: string, val: any) { this.filters.push({ col, op: "lte", val }); return this; }
  in(col: string, val: any[]) { this.filters.push({ col, op: "in", val }); return this; }
  is(col: string, val: any) { this.filters.push({ col, op: "is", val }); return this; }
  ilike(col: string, val: any) { this.filters.push({ col, op: "ilike", val }); return this; }
  like(col: string, val: any) { this.filters.push({ col, op: "like", val }); return this; }
  contains(col: string, val: any) { this.filters.push({ col, op: "contains", val }); return this; }
  match(obj: Record<string, any>) {
    Object.entries(obj).forEach(([col, val]) => this.filters.push({ col, op: "eq", val }));
    return this;
  }
  or(expr: string) {
    const group = expr.split(",").map((part) => {
      const [col, op, ...rest] = part.split(".");
      return { col, op, val: rest.join(".") } as Filter;
    });
    this.orGroups.push(group);
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) { this.order_ = { col, ascending: opts?.ascending }; return this; }
  private order_?: { col: string; ascending?: boolean };
  limit(n: number) { this.limitN = n; return this; }
  range(from: number, to: number) { this.rangeVal = [from, to]; return this; }
  single() { this.wantsSingle = true; return this; }
  maybeSingle() { this.wantsMaybeSingle = true; return this; }

  then<T1 = any, T2 = never>(
    onfulfilled?: ((v: any) => T1 | PromiseLike<T1>) | null,
    onrejected?: ((r: any) => T2 | PromiseLike<T2>) | null,
  ): Promise<T1 | T2> {
    return this.execute().then(onfulfilled as any, onrejected as any);
  }

  private async execute(): Promise<{ data: any; error: any; count?: number }> {
    if (this.headOnly) {
      // count-only queries never need row data back
      this.wantsCount = true;
    }
    const body = {
      table: this.table,
      op: this.op,
      filters: this.filters,
      orGroups: this.orGroups,
      payload: this.payload,
      order: this.order_,
      limit: this.limitN,
      range: this.rangeVal,
      single: this.wantsSingle,
      maybeSingle: this.wantsMaybeSingle,
      count: this.wantsCount,
    };
    const { res, body: result } = await apiFetch("/query", { method: "POST", body: JSON.stringify(body) });
    if (!res.ok) return { data: null, error: result.error ?? { message: "Request failed" } };
    if (this.headOnly) return { data: null, error: null, count: result.count };
    return result;
  }
}

// ---------------------------------------------------------------------------
// RPC + Edge Functions + Storage (stub) + Realtime (no-op)
// ---------------------------------------------------------------------------

async function rpc(fn: string, args?: Record<string, any>) {
  const { res, body } = await apiFetch(`/rpc/${fn}`, { method: "POST", body: JSON.stringify(args ?? {}) });
  if (!res.ok) return { data: null, error: body.error ?? { message: "RPC failed" } };
  return body;
}

const functionsApi = {
  async invoke(name: string, opts?: { body?: any }) {
    const { res, body } = await apiFetch(`/functions/${name}`, { method: "POST", body: JSON.stringify(opts?.body ?? {}) });
    if (!res.ok) return { data: null, error: { message: body.error ?? "Edge function error" } };
    return { data: body, error: null };
  },
};

// ---------------------------------------------------------------------------
// Document repository (R2-backed) — binary upload/download/delete.
// apiFetch always sets Content-Type: application/json and calls res.json(),
// which doesn't fit multipart uploads or binary downloads, so these use their
// own fetch calls against the dedicated /documents/* endpoints instead of
// going through apiFetch or the generic /query layer.
// ---------------------------------------------------------------------------

function authHeaders(): Record<string, string> {
  const session = loadSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

export const documentsApi = {
  async upload(file: File, meta: {
    title?: string; doc_type: string; customer_id?: string | null;
    sales_quote_id?: string | null; sales_invoice_id?: string | null; notes?: string | null;
  }) {
    const form = new FormData();
    form.append("file", file);
    form.append("title", meta.title || file.name);
    form.append("doc_type", meta.doc_type);
    if (meta.customer_id) form.append("customer_id", meta.customer_id);
    if (meta.sales_quote_id) form.append("sales_quote_id", meta.sales_quote_id);
    if (meta.sales_invoice_id) form.append("sales_invoice_id", meta.sales_invoice_id);
    if (meta.notes) form.append("notes", meta.notes);
    const res = await fetch(`${apiBase()}/documents/upload`, { method: "POST", headers: authHeaders(), body: form });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { data: null, error: body.error ?? { message: "Upload failed" } };
    return { data: body.data, error: null };
  },
  async download(id: string, filename: string) {
    const res = await fetch(`${apiBase()}/documents/${id}/download`, { headers: authHeaders() });
    if (!res.ok) return { error: { message: "Download failed" } };
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return { error: null };
  },
  async remove(id: string) {
    const res = await fetch(`${apiBase()}/documents/${id}`, { method: "DELETE", headers: authHeaders() });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { error: body.error ?? { message: "Delete failed" } };
    return { error: null };
  },
};

const storageApi = {
  from(_bucket: string) {
    return {
      async upload(path: string, file: File) {
        return { data: { path, url: URL.createObjectURL(file) }, error: null };
      },
      getPublicUrl(path: string) {
        return { data: { publicUrl: `blob:cloudflare-storage/${path}` } };
      },
    };
  },
};

const noopChannel = {
  on() { return noopChannel; },
  subscribe() { return noopChannel; },
};

export const cloudflareClient = {
  auth: cloudflareAuth,
  from(table: string) {
    return new QueryBuilder(table);
  },
  rpc,
  functions: functionsApi,
  storage: storageApi,
  channel(_name: string) {
    return noopChannel;
  },
  removeChannel(_channel: any) {},
};

// Raw-fetch login (authFlow.ts) needs the same base URL + dev two-step
// contract the Worker implements — exported so supabase.ts can hand it out.
export const CLOUDFLARE_FUNCTIONS_URL = () => apiBase();
