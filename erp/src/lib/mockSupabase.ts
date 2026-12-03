// A minimal in-browser stand-in for @supabase/supabase-js, used only when
// VITE_USE_MOCK=true (see supabase.ts). Backs `supabase.from()`, `.auth`,
// `.rpc()` and `.functions.invoke()` with an in-memory store persisted to
// localStorage, seeded with one demo business so the app is explorable
// without a live Supabase project. Never touched when the real client is in use.

import { buildSeed, DEMO_EMAIL, DEMO_PASSWORD, DEMO_IDS } from "./mockSeed";

type Row = Record<string, any>;

const DB_KEY = "speedmove_mock_db_v1";
const USERS_KEY = "speedmove_mock_users_v1";
const SESSION_KEY = "speedmove_mock_session_v1";

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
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
    // ignore (e.g. private browsing quota)
  }
}

let DB: Record<string, Row[]> = {};

function ensureSeeded() {
  DB = readJSON(DB_KEY, {});
  if (Object.keys(DB).length > 0) return;
  DB = buildSeed();
  writeJSON(DB_KEY, DB);

  const users = readJSON<any[]>(USERS_KEY, []);
  if (!users.find((u) => u.email === DEMO_EMAIL)) {
    users.push({
      id: DEMO_IDS.DEMO_USER_ID,
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      user_metadata: {
        full_name: "Jane Wanjiru",
        company_name: "Wanjiru General Traders",
        phone: "+254712345678",
      },
      created_at: new Date().toISOString(),
    });
    writeJSON(USERS_KEY, users);
  }
}

function table(name: string): Row[] {
  if (!DB[name]) DB[name] = [];
  return DB[name];
}
function persist() {
  writeJSON(DB_KEY, DB);
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

type Filter = { col: string; op: string; val: any };

function likeToRegExp(pattern: string, flags: string) {
  const escaped = String(pattern).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*");
  return new RegExp(`^${escaped}$`, flags);
}

function applyOp(row: Row, f: Filter): boolean {
  const v = row[f.col];
  switch (f.op) {
    case "eq":
      return v === f.val;
    case "neq":
      return v !== f.val;
    case "gt":
      return v != null && v > f.val;
    case "gte":
      return v != null && v >= f.val;
    case "lt":
      return v != null && v < f.val;
    case "lte":
      return v != null && v <= f.val;
    case "in":
      return Array.isArray(f.val) && f.val.includes(v);
    case "is":
      return v === f.val || (f.val === null && v == null);
    case "ilike":
      return likeToRegExp(f.val, "i").test(String(v ?? ""));
    case "like":
      return likeToRegExp(f.val, "").test(String(v ?? ""));
    case "contains":
      if (Array.isArray(v)) {
        return Array.isArray(f.val) ? f.val.every((x) => v.includes(x)) : v.includes(f.val);
      }
      try {
        return JSON.stringify(v ?? "").includes(JSON.stringify(f.val));
      } catch {
        return false;
      }
    default:
      return true;
  }
}

// ---------------------------------------------------------------------------
// Query builder — thenable, chainable, generic across every table.
// ---------------------------------------------------------------------------

class QueryBuilder implements PromiseLike<{ data: any; error: any; count?: number }> {
  private filters: Filter[] = [];
  private orGroups: Filter[][] = [];
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: any = null;
  private orderCol: string | null = null;
  private orderAsc = true;
  private limitN: number | null = null;
  private rangeFrom: number | null = null;
  private rangeTo: number | null = null;
  private wantsSingle = false;
  private wantsMaybeSingle = false;
  private headOnly = false;

  constructor(private tableName: string) {}

  select(_cols?: string, opts?: { count?: "exact"; head?: boolean }) {
    if (opts?.head) this.headOnly = true;
    return this;
  }
  insert(payload: any) {
    this.op = "insert";
    this.payload = payload;
    return this;
  }
  update(payload: any) {
    this.op = "update";
    this.payload = payload;
    return this;
  }
  upsert(payload: any) {
    this.op = "upsert";
    this.payload = payload;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }

  eq(col: string, val: any) {
    this.filters.push({ col, op: "eq", val });
    return this;
  }
  neq(col: string, val: any) {
    this.filters.push({ col, op: "neq", val });
    return this;
  }
  gt(col: string, val: any) {
    this.filters.push({ col, op: "gt", val });
    return this;
  }
  gte(col: string, val: any) {
    this.filters.push({ col, op: "gte", val });
    return this;
  }
  lt(col: string, val: any) {
    this.filters.push({ col, op: "lt", val });
    return this;
  }
  lte(col: string, val: any) {
    this.filters.push({ col, op: "lte", val });
    return this;
  }
  in(col: string, val: any[]) {
    this.filters.push({ col, op: "in", val });
    return this;
  }
  is(col: string, val: any) {
    this.filters.push({ col, op: "is", val });
    return this;
  }
  ilike(col: string, val: any) {
    this.filters.push({ col, op: "ilike", val });
    return this;
  }
  like(col: string, val: any) {
    this.filters.push({ col, op: "like", val });
    return this;
  }
  contains(col: string, val: any) {
    this.filters.push({ col, op: "contains", val });
    return this;
  }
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
  order(col: string, opts?: { ascending?: boolean }) {
    this.orderCol = col;
    this.orderAsc = opts?.ascending !== false;
    return this;
  }
  limit(n: number) {
    this.limitN = n;
    return this;
  }
  range(from: number, to: number) {
    this.rangeFrom = from;
    this.rangeTo = to;
    return this;
  }
  single() {
    this.wantsSingle = true;
    return this;
  }
  maybeSingle() {
    this.wantsMaybeSingle = true;
    return this;
  }

  private rowMatches(r: Row): boolean {
    if (this.filters.length && !this.filters.every((f) => applyOp(r, f))) return false;
    if (this.orGroups.length && !this.orGroups.every((group) => group.some((f) => applyOp(r, f)))) return false;
    return true;
  }

  private shape(data: any[], error: any, count?: number) {
    if (this.wantsSingle) {
      if (data.length === 0) return { data: null, error: { message: "No rows found" }, count };
      return { data: data[0], error: null, count };
    }
    if (this.wantsMaybeSingle) {
      return { data: data[0] ?? null, error: null, count };
    }
    return { data, error, count };
  }

  private execute(): { data: any; error: any; count?: number } {
    const rows = table(this.tableName);

    if (this.op === "insert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const inserted = items.map((item) => {
        const row = { id: item.id ?? uid(this.tableName), created_at: new Date().toISOString(), ...item };
        rows.push(row);
        return row;
      });
      persist();
      return this.shape(inserted, null);
    }

    if (this.op === "upsert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const results = items.map((item) => {
        const idx = item.id != null ? rows.findIndex((r) => r.id === item.id) : -1;
        if (idx >= 0) {
          rows[idx] = { ...rows[idx], ...item, updated_at: new Date().toISOString() };
          return rows[idx];
        }
        const row = { id: item.id ?? uid(this.tableName), created_at: new Date().toISOString(), ...item };
        rows.push(row);
        return row;
      });
      persist();
      return this.shape(results, null);
    }

    let matched = rows.filter((r) => this.rowMatches(r));

    if (this.op === "update") {
      matched.forEach((r) => Object.assign(r, this.payload, { updated_at: new Date().toISOString() }));
      persist();
      return this.shape(matched, null);
    }

    if (this.op === "delete") {
      DB[this.tableName] = rows.filter((r) => !matched.includes(r));
      persist();
      return this.shape(matched, null);
    }

    if (this.orderCol) {
      const col = this.orderCol;
      matched = [...matched].sort((a, b) => {
        const av = a[col];
        const bv = b[col];
        if (av == null && bv == null) return 0;
        if (av == null) return this.orderAsc ? -1 : 1;
        if (bv == null) return this.orderAsc ? 1 : -1;
        if (av < bv) return this.orderAsc ? -1 : 1;
        if (av > bv) return this.orderAsc ? 1 : -1;
        return 0;
      });
    }

    const count = matched.length;
    if (this.rangeFrom != null && this.rangeTo != null) matched = matched.slice(this.rangeFrom, this.rangeTo + 1);
    if (this.limitN != null) matched = matched.slice(0, this.limitN);

    if (this.headOnly) return { data: null, error: null, count };
    return this.shape(matched, null, count);
  }

  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve()
      .then(() => this.execute())
      .then(onfulfilled as any, onrejected as any);
  }
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

type AuthListener = (event: string, session: any) => void;
let listeners: AuthListener[] = [];

function loadUsers(): any[] {
  return readJSON(USERS_KEY, []);
}
function saveUsers(u: any[]) {
  writeJSON(USERS_KEY, u);
}
function loadSession(): any {
  return readJSON(SESSION_KEY, null);
}
function saveSession(s: any) {
  if (s) writeJSON(SESSION_KEY, s);
  else localStorage.removeItem(SESSION_KEY);
}
function makeSession(user: any) {
  return {
    access_token: `mock_token_${user.id}`,
    refresh_token: `mock_refresh_${user.id}`,
    expires_in: 3600,
    token_type: "bearer",
    user,
  };
}
function notify(event: string, session: any) {
  listeners.forEach((l) => l(event, session));
}

// Sessions created by the mocked login-step1/login-step2 edge-function flow
// (see installMockFetch below) are staged here so a later auth.setSession
// call — which is what authFlow.ts actually uses to apply the session — can
// pick them back up by access token, same as the real two-step login flow.
const pendingSessions = new Map<string, any>();

export const mockAuth = {
  async signUp({ email, password, options }: any) {
    const users = loadUsers();
    if (users.find((u) => u.email === email)) {
      return { data: { user: null, session: null }, error: { message: "User already registered" } };
    }
    const user = {
      id: uid("user"),
      email,
      user_metadata: options?.data ?? {},
      created_at: new Date().toISOString(),
    };
    users.push({ ...user, password });
    saveUsers(users);
    const session = makeSession(user);
    saveSession(session);
    setTimeout(() => notify("SIGNED_IN", session), 0);
    return { data: { user, session }, error: null };
  },
  async signInWithPassword({ email, password }: any) {
    const users = loadUsers();
    const found = users.find((u) => u.email === email && u.password === password);
    if (!found) return { data: { user: null, session: null }, error: { message: "Invalid login credentials" } };
    const { password: _pw, ...user } = found;
    const session = makeSession(user);
    saveSession(session);
    setTimeout(() => notify("SIGNED_IN", session), 0);
    return { data: { user, session }, error: null };
  },
  async signOut() {
    saveSession(null);
    setTimeout(() => notify("SIGNED_OUT", null), 0);
    return { error: null };
  },
  async setSession({ access_token }: { access_token: string; refresh_token: string }) {
    const session = pendingSessions.get(access_token);
    if (!session) return { data: { session: null, user: null }, error: { message: "Session not found" } };
    pendingSessions.delete(access_token);
    saveSession(session);
    setTimeout(() => notify("SIGNED_IN", session), 0);
    return { data: { session, user: session.user }, error: null };
  },
  async getSession() {
    return { data: { session: loadSession() }, error: null };
  },
  async getUser() {
    const s = loadSession();
    return { data: { user: s?.user ?? null }, error: null };
  },
  async resend(_args: any) {
    return { error: null };
  },
  onAuthStateChange(cb: AuthListener) {
    listeners.push(cb);
    setTimeout(() => cb("INITIAL_SESSION", loadSession()), 0);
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
// RPC + Edge Functions (stubbed)
// ---------------------------------------------------------------------------

async function rpc(fn: string, args?: Record<string, any>) {
  if (fn === "generate_invoice_number") {
    const invs = table("invoices").filter((i) => i.business_id === args?.p_business_id);
    return { data: `INV-${String(invs.length + 1).padStart(4, "0")}`, error: null };
  }
  return { data: null, error: null };
}

// Shared by functions.invoke() (used by most edge-function calls) and the
// fetch() interceptor below (used by authFlow.ts's two-step login, which
// hits the functions URL with a raw fetch instead of the Supabase client).
// Keeping it in one place means both paths behave identically. Returns
// { status, body }.
async function invokeEdgeFunction(name: string, body: any): Promise<{ status: number; body: any }> {
  switch (name) {
    case "login-step1": {
      const users = loadUsers();
      const found = users.find((u) => u.email === body?.email && u.password === body?.password);
      if (!found) return { status: 401, body: { error: "Invalid email or password" } };
      return { status: 200, body: { message: `Verification code sent to ${body?.email} (mock — use any 6-digit code).` } };
    }
    case "login-step2": {
      const users = loadUsers();
      const found = users.find((u) => u.email === body?.email);
      if (!found) return { status: 401, body: { error: "Invalid or expired code" } };
      const { password: _pw, ...user } = found;
      const session = makeSession(user);
      pendingSessions.set(session.access_token, session);
      return { status: 200, body: { session: { access_token: session.access_token, refresh_token: session.refresh_token } } };
    }
    case "chat":
      return {
        status: 200,
        body: { reply: "This is a demo response — the mocked backend has no real assistant behind it. Connect a live backend to get real answers here." },
      };
    case "mpesa-stk-push":
      return {
        status: 200,
        body: { success: true, CheckoutRequestID: uid("ws_CO"), ResponseDescription: "Success. Request accepted for processing (simulated)." },
      };
    case "mpesa-b2c":
      return {
        status: 200,
        body: {
          success: true,
          ConversationID: uid("conv"),
          message: "Simulated payout accepted — no real Safaricom call in this mock (same gap the real app has today).",
        },
      };
    case "mpesa-auth":
      return { status: 200, body: { access_token: uid("token") } };
    case "mpesa-c2b-register":
    case "mpesa-b2b":
      return { status: 200, body: { success: true } };
    case "get-public-invoice": {
      const invId = body?.invoice_id ?? body?.id;
      const inv = table("invoices").find((i) => i.id === invId);
      if (!inv) return { status: 404, body: { error: "Invoice not found" } };
      return { status: 200, body: inv };
    }
    default:
      return { status: 200, body: { success: true, mocked: true } };
  }
}

const functionsApi = {
  async invoke(name: string, opts?: { body?: any }) {
    const { status, body } = await invokeEdgeFunction(name, opts?.body);
    if (status >= 400) return { data: null, error: { message: body?.error ?? "Edge function error" } };
    return { data: body, error: null };
  },
};

// ---------------------------------------------------------------------------
// Storage (just enough for the logo upload flow)
// ---------------------------------------------------------------------------

const storageApi = {
  from(_bucket: string) {
    return {
      async upload(_path: string, file: File) {
        return { data: { path: _path, url: URL.createObjectURL(file) }, error: null };
      },
      getPublicUrl(path: string) {
        return { data: { publicUrl: `blob:mock-storage/${path}` } };
      },
    };
  },
};

// Document repository mock — blob URLs only, so files don't survive a reload
// (no real storage backend in mock mode). Good enough for exploring the
// Documents/Attachments UI locally; the Cloudflare backend is what persists
// real files via R2 (see cloudflareClient.ts's documentsApi).
const mockBlobUrls = new Map<string, string>();
export const mockDocumentsApi = {
  async upload(file: File, meta: {
    title?: string; doc_type: string; customer_id?: string | null;
    sales_quote_id?: string | null; sales_invoice_id?: string | null; notes?: string | null;
  }) {
    ensureSeeded();
    const id = uid("doc");
    mockBlobUrls.set(id, URL.createObjectURL(file));
    const row = {
      id, title: meta.title || file.name, doc_type: meta.doc_type,
      customer_id: meta.customer_id ?? null, sales_quote_id: meta.sales_quote_id ?? null,
      sales_invoice_id: meta.sales_invoice_id ?? null, r2_key: id, filename: file.name,
      content_type: file.type || null, size_bytes: file.size, notes: meta.notes ?? null,
      uploaded_by: null, created_at: new Date().toISOString(), updated_at: null,
    };
    table("documents").push(row);
    persist();
    return { data: row, error: null };
  },
  async download(id: string, filename: string) {
    const url = mockBlobUrls.get(id);
    if (!url) return { error: { message: "File not available in this session (mock storage doesn't persist across reloads)" } };
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return { error: null };
  },
  async remove(id: string) {
    ensureSeeded();
    DB.documents = table("documents").filter((r) => r.id !== id);
    persist();
    mockBlobUrls.delete(id);
    return { error: null };
  },
};

// Realtime isn't implemented (no server to push changes from) — channel()
// returns a no-op chain so components that subscribe to postgres_changes
// just keep showing whatever they loaded on mount instead of crashing.
const noopChannel = {
  on() {
    return noopChannel;
  },
  subscribe() {
    return noopChannel;
  },
};

export const mockSupabase = {
  auth: mockAuth,
  from(tableName: string) {
    return new QueryBuilder(tableName);
  },
  rpc,
  functions: functionsApi,
  storage: storageApi,
  channel(_name: string) {
    return noopChannel;
  },
  removeChannel(_channel: any) {},
};

// ---------------------------------------------------------------------------
// Init — called once from supabase.ts when VITE_USE_MOCK=true. Never runs,
// and never touches window.fetch, when the real Supabase client is in use.
// ---------------------------------------------------------------------------

let installed = false;

export function initMockBackend() {
  if (installed) return;
  installed = true;
  ensureSeeded();

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : (input as Request).url;
    const match = url.match(/\/functions\/v1\/([^/?]+)/);
    if (!match) return originalFetch(input, init);

    const name = match[1];
    let body: any = {};
    try {
      const raw = init?.body ?? (input instanceof Request ? await input.clone().text() : undefined);
      if (raw) body = JSON.parse(raw as string);
    } catch {
      // no/invalid JSON body — proceed with {}
    }
    const { status, body: responseBody } = await invokeEdgeFunction(name, body);
    return new Response(JSON.stringify(responseBody), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
}
