// Blavia's Cloudflare backend: hand-rolled auth (PBKDF2 + HS256 JWT) and a
// generic REST-over-D1 query layer that mirrors the Supabase-JS query
// builder shape (eq/order/limit/single/...), so the frontend's
// cloudflareClient.ts can forward calls almost verbatim. See ../README.md
// for what's intentionally not here yet (per-table business_id enforcement
// beyond auth, most of the 18 original edge functions).

export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  DOCS: R2Bucket;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// ---------------------------------------------------------------------------
// Password hashing (PBKDF2-SHA256, Workers-native via crypto.subtle)
// ---------------------------------------------------------------------------

async function hashPassword(password: string, saltB64?: string): Promise<{ hash: string; salt: string }> {
  const salt = saltB64 ? b64ToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return { hash: bytesToB64(new Uint8Array(bits)), salt: bytesToB64(salt) };
}

async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  const check = await hashPassword(password, salt);
  return check.hash === hash;
}

function bytesToB64(b: Uint8Array): string {
  let s = "";
  for (const byte of b) s += String.fromCharCode(byte);
  return btoa(s);
}
function b64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}
function b64url(bytes: Uint8Array | string): string {
  const b64 = typeof bytes === "string" ? btoa(bytes) : bytesToB64(bytes);
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(s: string): string {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  return atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
}

// ---------------------------------------------------------------------------
// JWT (HS256) — minimal, dependency-free
// ---------------------------------------------------------------------------

async function signJwt(payload: Record<string, unknown>, secret: string): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const headerPart = b64url(JSON.stringify(header));
  const payloadPart = b64url(JSON.stringify(payload));
  const data = `${headerPart}.${payloadPart}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const sigPart = b64url(new Uint8Array(sig));
  return `${data}.${sigPart}`;
}

async function verifyJwt(token: string, secret: string): Promise<Record<string, any> | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, sigPart] = parts;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sigBytes = b64ToBytes(sigPart.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (sigPart.length % 4)) % 4));
  const valid = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(`${headerPart}.${payloadPart}`));
  if (!valid) return null;
  try {
    const payload = JSON.parse(b64urlDecode(payloadPart));
    if (payload.exp && Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

// YYYYMM prefix for reference numbers, e.g. "202512" for Dec 2025.
function yyyymm(d = new Date()): string {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function getBearer(req: Request): string | null {
  const auth = req.headers.get("Authorization") ?? "";
  const m = auth.match(/^Bearer (.+)$/);
  return m ? m[1] : null;
}

async function requireUser(req: Request, env: Env): Promise<{ id: string; email: string } | null> {
  const token = getBearer(req);
  if (!token) return null;
  const payload = await verifyJwt(token, env.JWT_SECRET);
  if (!payload?.sub) return null;
  return { id: payload.sub, email: payload.email };
}

// Resolves the caller's tenant on top of requireUser. businessId is null
// for a brand-new signup that hasn't created (or been linked to) a
// `businesses` row yet — the bootstrap step (AuthContext's lazy insert)
// is the one case allowed to proceed without one. Every other table with
// a business_id column is scoped against this value server-side, never
// against whatever the client's query claims.
async function requireUserWithBusiness(
  req: Request,
  env: Env,
): Promise<{ id: string; email: string; businessId: string | null } | null> {
  const user = await requireUser(req, env);
  if (!user) return null;
  const profile = await env.DB.prepare("SELECT business_id FROM profiles WHERE id = ?").bind(user.id).first<any>();
  return { ...user, businessId: profile?.business_id ?? null };
}

// ---------------------------------------------------------------------------
// Generic D1 query layer — mirrors the Supabase-JS filter/op vocabulary
// ---------------------------------------------------------------------------

const ALLOWED_TABLES = new Set([
  "approval_logs", "assets", "audit_logs", "balance_sheet", "balance_snapshots", "budgets",
  "businesses", "business_inbound_emails", "cashflow_forecasts", "cashflow_statement",
  "categories", "contacts", "dashboard_widgets", "employees", "etims_configs", "etims_invoices",
  "etims_items", "inbound_emails", "invoice_items", "invoice_queue", "invoices", "liabilities",
  "mpesa_configs", "mpesa_transactions", "payments", "payroll", "payroll_runs", "payroll_settings",
  "payslips", "pending_matches", "pnl_snapshots", "profiles", "scheduled_expenses", "tax_rules",
  "transactions", "waitlist_entries",
  // Speedmove ERP tables (see ../erp_schema.sql)
  "companies", "accounts", "customers", "suppliers",
  "sales_quotes", "sales_quote_line_items",
  "sales_invoices", "sales_invoice_line_items",
  "purchase_invoices", "purchase_invoice_line_items",
  "receipts", "erp_payments", "exchange_rates", "audit_log", "documents",
]);

// Tables that get an audit_log row written on create/update/delete via /query.
const AUDITED_TABLES = new Set([
  "sales_quotes", "sales_invoices", "purchase_invoices", "receipts", "erp_payments", "accounts",
]);

async function writeAuditLog(env: Env, table: string, rowId: string, action: string, userId: string | null, summary: string) {
  try {
    await env.DB.prepare(
      `INSERT INTO audit_log (id, table_name, row_id, action, user_id, timestamp, summary) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(crypto.randomUUID(), table, rowId, action, userId, new Date().toISOString(), summary).run();
  } catch {
    // audit logging must never block the primary mutation
  }
}

const INTEGER_ID_TABLES = new Set(["approval_logs", "balance_snapshots", "categories", "payments", "transactions"]);

const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const assertIdent = (s: string) => {
  if (!IDENT_RE.test(s)) throw new Error(`Invalid identifier: ${s}`);
  return s;
};

const columnCache = new Map<string, Set<string>>();
async function getColumns(env: Env, table: string): Promise<Set<string>> {
  const cached = columnCache.get(table);
  if (cached) return cached;
  const { results } = await env.DB.prepare(`PRAGMA table_info(${table})`).all();
  const cols = new Set((results as any[]).map((r) => r.name as string));
  columnCache.set(table, cols);
  return cols;
}

type Filter = { col: string; op: string; val: any };

function buildWhere(filters: Filter[], orGroups: Filter[][]): { sql: string; params: any[] } {
  const parts: string[] = [];
  const params: any[] = [];
  for (const f of filters) {
    const col = assertIdent(f.col);
    switch (f.op) {
      case "eq": parts.push(`${col} = ?`); params.push(f.val); break;
      case "neq": parts.push(`${col} != ?`); params.push(f.val); break;
      case "gt": parts.push(`${col} > ?`); params.push(f.val); break;
      case "gte": parts.push(`${col} >= ?`); params.push(f.val); break;
      case "lt": parts.push(`${col} < ?`); params.push(f.val); break;
      case "lte": parts.push(`${col} <= ?`); params.push(f.val); break;
      case "is": parts.push(f.val === null ? `${col} IS NULL` : `${col} = ?`); if (f.val !== null) params.push(f.val); break;
      case "in": {
        const arr = Array.isArray(f.val) ? f.val : [f.val];
        parts.push(`${col} IN (${arr.map(() => "?").join(",")})`);
        params.push(...arr);
        break;
      }
      case "like": parts.push(`${col} LIKE ?`); params.push(f.val); break;
      case "ilike": parts.push(`LOWER(${col}) LIKE LOWER(?)`); params.push(f.val); break;
      case "contains": parts.push(`${col} LIKE ?`); params.push(`%${f.val}%`); break;
      default: throw new Error(`Unsupported op: ${f.op}`);
    }
  }
  for (const group of orGroups) {
    const orParts: string[] = [];
    for (const f of group) {
      const col = assertIdent(f.col);
      orParts.push(`${col} = ?`);
      params.push(f.val);
    }
    if (orParts.length) parts.push(`(${orParts.join(" OR ")})`);
  }
  return { sql: parts.length ? `WHERE ${parts.join(" AND ")}` : "", params };
}

interface QueryBody {
  table: string;
  op: "select" | "insert" | "update" | "upsert" | "delete";
  filters?: Filter[];
  orGroups?: Filter[][];
  payload?: any;
  order?: { col: string; ascending?: boolean };
  limit?: number;
  range?: [number, number];
  single?: boolean;
  maybeSingle?: boolean;
  count?: boolean;
}

// Tables where the row's own `id` IS the tenant — there is no separate
// business_id column to filter on; isolation means "only your own row(s)".
const SELF_SCOPED_TABLES = new Set(["businesses"]);

// runQuery is the only place every /query and /rpc call funnels through, so
// tenant isolation is enforced once, here, instead of trusting each caller
// to send the right filter. businessId comes from the server-resolved JWT
// → profiles lookup (requireUserWithBusiness), never from the request body.
async function runQuery(
  env: Env,
  body: QueryBody,
  userId: string | null = null,
  businessId: string | null = null,
): Promise<{ data: any; error: any; count?: number }> {
  const table = assertIdent(body.table);
  if (!ALLOWED_TABLES.has(table)) return { data: null, error: { message: `Unknown table: ${table}` } };
  const cols = await getColumns(env, table);
  const audited = AUDITED_TABLES.has(table);
  const isTenantScoped = cols.has("business_id");
  const isSelfScoped = SELF_SCOPED_TABLES.has(table);
  const isProfiles = table === "profiles";

  // Strip any client-supplied business_id/id filter that would otherwise let
  // a caller point their query at someone else's tenant, then inject the
  // server-resolved one. (A legitimate query for "my own business_id" still
  // works — it just can't be overridden to someone else's.)
  let filters = (body.filters ?? []).filter((f) => {
    if (isTenantScoped && f.col === "business_id") return false;
    if (isSelfScoped && f.col === "id") return false;
    if (isProfiles && f.col === "id") return false;
    return true;
  });
  const orGroups = body.orGroups ?? [];

  if (isProfiles) {
    // A profile row is scoped by its own id, never by business_id — it IS
    // the thing that declares which business a user belongs to, so gating
    // it on an already-resolved business_id is a chicken-and-egg deadlock
    // that would make it impossible for a brand-new user to ever bootstrap
    // (their first profiles insert is exactly what sets business_id).
    if (!userId) return { data: null, error: { message: "Not authenticated" } };
    filters = [...filters, { col: "id", op: "eq", val: userId }];
  } else if (isTenantScoped) {
    if (!businessId && table !== "businesses") {
      return { data: null, error: { message: "No business associated with this account yet" } };
    }
    if (businessId) filters = [...filters, { col: "business_id", op: "eq", val: businessId }];
  } else if (isSelfScoped) {
    if (!businessId) {
      // Bootstrap: a brand-new user has no business yet, so a select
      // naturally returns nothing; an insert (creating their first
      // business) is allowed through untouched below.
      if (body.op === "select" || body.op === "update" || body.op === "delete") {
        filters = [...filters, { col: "id", op: "eq", val: "__none__" }];
      }
    } else {
      filters = [...filters, { col: "id", op: "eq", val: businessId }];
    }
  }

  if (body.op === "insert" || body.op === "upsert") {
    const items: any[] = Array.isArray(body.payload) ? body.payload : [body.payload];
    const rows: any[] = [];
    for (const item of items) {
      const row = { ...item };
      // Force the tenant/ownership columns server-side — never trust the
      // client's payload for these, same reasoning as the filter rewrite above.
      if (isProfiles) {
        row.id = userId;
        if (businessId) {
          // Already linked — a profile can't be moved to a different tenant.
          row.business_id = businessId;
        } else if (row.business_id) {
          // Bootstrap: linking this (brand-new) profile to a business for
          // the first time. Only allowed onto a business this user actually
          // owns, so a crafted payload can't attach someone to another
          // tenant's business_id and inherit its data access.
          const owned = await env.DB.prepare("SELECT 1 FROM businesses WHERE id = ? AND owner_id = ?")
            .bind(row.business_id, userId)
            .first();
          if (!owned) return { data: null, error: { message: "You don't own that business" } };
        }
      } else if (isTenantScoped) {
        row.business_id = businessId;
      } else if (isSelfScoped && !businessId && userId) {
        // Bootstrap: creating this user's own first business — force
        // ownership server-side rather than trusting the client's payload.
        row.owner_id = userId;
      }
      if (!row.id && cols.has("id") && !INTEGER_ID_TABLES.has(table)) row.id = crypto.randomUUID();
      if (cols.has("created_at") && !row.created_at) row.created_at = new Date().toISOString();
      if (cols.has("created_by") && !row.created_by && userId) row.created_by = userId;
      const entries = Object.entries(row).filter(([k]) => cols.has(k));
      const colNames = entries.map(([k]) => assertIdent(k));
      const placeholders = colNames.map(() => "?").join(",");
      const stmt =
        body.op === "upsert" && row.id
          ? `INSERT INTO ${table} (${colNames.join(",")}) VALUES (${placeholders}) ` +
            `ON CONFLICT(id) DO UPDATE SET ${colNames.filter((c) => c !== "id").map((c) => `${c} = excluded.${c}`).join(",")} ` +
            `RETURNING *`
          : `INSERT INTO ${table} (${colNames.join(",")}) VALUES (${placeholders}) RETURNING *`;
      const { results } = await env.DB.prepare(stmt).bind(...entries.map(([, v]) => v)).all();
      rows.push(results[0]);
      if (audited && results[0]) {
        await writeAuditLog(env, table, String(results[0].id), "create", userId, `Created ${table.replace(/_/g, " ")}`);
      }
    }
    return shape(rows, body);
  }

  if (body.op === "update") {
    const payload = { ...body.payload };
    if (cols.has("updated_at")) payload.updated_at = new Date().toISOString();
    const entries = Object.entries(payload).filter(([k]) => cols.has(k));
    const setSql = entries.map(([k]) => `${assertIdent(k)} = ?`).join(",");
    const { sql: whereSql, params: whereParams } = buildWhere(filters, orGroups);
    const stmt = `UPDATE ${table} SET ${setSql} ${whereSql} RETURNING *`;
    const { results } = await env.DB.prepare(stmt).bind(...entries.map(([, v]) => v), ...whereParams).all();
    if (audited) {
      const action = typeof payload.status === "string" && payload.status === "void" ? "void" : "update";
      for (const r of results as any[]) {
        await writeAuditLog(env, table, String(r.id), action, userId, `Updated ${table.replace(/_/g, " ")}`);
      }
    }
    return shape(results, body);
  }

  if (body.op === "delete") {
    const { sql: whereSql, params: whereParams } = buildWhere(filters, orGroups);
    const stmt = `DELETE FROM ${table} ${whereSql} RETURNING *`;
    const { results } = await env.DB.prepare(stmt).bind(...whereParams).all();
    if (audited) {
      for (const r of results as any[]) {
        await writeAuditLog(env, table, String(r.id), "void", userId, `Deleted ${table.replace(/_/g, " ")}`);
      }
    }
    return shape(results, body);
  }

  // select
  const { sql: whereSql, params: whereParams } = buildWhere(filters, orGroups);
  let sql = `SELECT * FROM ${table} ${whereSql}`;
  if (body.order) sql += ` ORDER BY ${assertIdent(body.order.col)} ${body.order.ascending === false ? "DESC" : "ASC"}`;
  if (body.range) sql += ` LIMIT ${body.range[1] - body.range[0] + 1} OFFSET ${body.range[0]}`;
  else if (body.limit != null) sql += ` LIMIT ${Number(body.limit)}`;
  const { results } = await env.DB.prepare(sql).bind(...whereParams).all();

  // Quote auto-expiry: no cron job — lazily flip status on read instead. Any
  // 'active' quote whose expiry_date has passed is persisted as 'expired'
  // right here, so every list/detail view is always consistent without a
  // scheduled worker. See erp_schema.sql / README for the tradeoff.
  if (table === "sales_quotes" && Array.isArray(results) && results.length) {
    const today = new Date().toISOString().slice(0, 10);
    const toExpire = (results as any[]).filter((r) => r.status === "active" && r.expiry_date && r.expiry_date < today);
    for (const r of toExpire) {
      r.status = "expired";
      await env.DB.prepare("UPDATE sales_quotes SET status = 'expired', updated_at = ? WHERE id = ?").bind(new Date().toISOString(), r.id).run();
    }
  }

  let count: number | undefined;
  if (body.count) {
    const countSql = `SELECT COUNT(*) as c FROM ${table} ${whereSql}`;
    const countRes = await env.DB.prepare(countSql).bind(...whereParams).first<{ c: number }>();
    count = countRes?.c ?? 0;
  }
  return shape(results, body, count);
}

function shape(rows: any[], body: QueryBody, count?: number) {
  if (body.single) {
    if (rows.length === 0) return { data: null, error: { message: "No rows found" }, count };
    return { data: rows[0], error: null, count };
  }
  if (body.maybeSingle) return { data: rows[0] ?? null, error: null, count };
  return { data: rows, error: null, count };
}

// ---------------------------------------------------------------------------
// Simulated edge functions (no real M-Pesa/KRA credentials exist in dev)
// ---------------------------------------------------------------------------

function simulatedFunction(name: string, body: any): any {
  switch (name) {
    case "chat":
      return { reply: "This is the Cloudflare dev backend — no real assistant is wired up yet." };
    case "mpesa-stk-push":
      return { success: true, CheckoutRequestID: crypto.randomUUID(), ResponseDescription: "Accepted for processing (simulated)." };
    case "mpesa-b2c":
      return { success: true, ConversationID: crypto.randomUUID(), message: "Simulated payout — no real Safaricom call yet." };
    case "mpesa-auth":
      return { access_token: crypto.randomUUID() };
    case "mpesa-c2b-register":
    case "mpesa-b2b":
      return { success: true };
    default:
      return { success: true, simulated: true };
  }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

    try {
      // -- Auth --
      if (url.pathname === "/auth/signup" && req.method === "POST") {
        const body = await req.json<any>();
        const email = String(body.email || "").toLowerCase().trim();
        if (!email || !body.password) return json({ error: "email and password required" }, 400);
        const existing = await env.DB.prepare("SELECT id FROM auth_users WHERE email = ?").bind(email).first();
        if (existing) return json({ error: "User already registered" }, 409);
        const { hash, salt } = await hashPassword(body.password);
        const id = crypto.randomUUID();
        await env.DB.prepare(
          `INSERT INTO auth_users (id, email, password_hash, password_salt, full_name, company_name, phone, terms_accepted_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(id, email, hash, salt, body.full_name ?? null, body.company_name ?? null, body.phone ?? null, body.terms_accepted_at ?? null, new Date().toISOString()).run();
        const token = await signJwt({ sub: id, email, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30 }, env.JWT_SECRET);
        return json({ user: { id, email, user_metadata: { full_name: body.full_name, company_name: body.company_name, phone: body.phone } }, session: { access_token: token } });
      }

      if (url.pathname === "/auth/login" && req.method === "POST") {
        const body = await req.json<any>();
        const email = String(body.email || "").toLowerCase().trim();
        const row = await env.DB.prepare("SELECT * FROM auth_users WHERE email = ?").bind(email).first<any>();
        if (!row) return json({ error: "Invalid email or password" }, 401);
        const ok = await verifyPassword(body.password, row.password_hash, row.password_salt);
        if (!ok) return json({ error: "Invalid email or password" }, 401);
        const token = await signJwt({ sub: row.id, email, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30 }, env.JWT_SECRET);
        return json({
          user: { id: row.id, email, user_metadata: { full_name: row.full_name, company_name: row.company_name, phone: row.phone } },
          session: { access_token: token },
        });
      }

      // Dev-mode two-step login, matching the frontend's existing authFlow.ts
      // contract (password check, then an emailed code). There is no real
      // email step here: step1 only checks the password so a wrong one never
      // reaches step2, and step2 accepts any 6-digit code for whoever owns
      // that email — same permissiveness as the local mock backend. Fine for
      // development; replace with a real emailed OTP before production.
      if (url.pathname === "/auth/login-step1" && req.method === "POST") {
        const body = await req.json<any>();
        const email = String(body.email || "").toLowerCase().trim();
        const row = await env.DB.prepare("SELECT * FROM auth_users WHERE email = ?").bind(email).first<any>();
        if (!row) return json({ error: "Invalid email or password" }, 401);
        const ok = await verifyPassword(body.password, row.password_hash, row.password_salt);
        if (!ok) return json({ error: "Invalid email or password" }, 401);
        return json({ message: `Verification code sent to ${email} (dev mode — any 6-digit code works).` });
      }

      if (url.pathname === "/auth/login-step2" && req.method === "POST") {
        const body = await req.json<any>();
        const email = String(body.email || "").toLowerCase().trim();
        const row = await env.DB.prepare("SELECT * FROM auth_users WHERE email = ?").bind(email).first<any>();
        if (!row) return json({ error: "Invalid or expired code" }, 401);
        const token = await signJwt({ sub: row.id, email, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30 }, env.JWT_SECRET);
        return json({ session: { access_token: token, refresh_token: token } });
      }

      if (url.pathname === "/auth/session" && req.method === "GET") {
        const user = await requireUser(req, env);
        if (!user) return json({ user: null });
        const row = await env.DB.prepare("SELECT * FROM auth_users WHERE id = ?").bind(user.id).first<any>();
        if (!row) return json({ user: null });
        return json({ user: { id: row.id, email: row.email, user_metadata: { full_name: row.full_name, company_name: row.company_name, phone: row.phone } } });
      }

      // -- Generic table query --
      if (url.pathname === "/query" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const body = await req.json<QueryBody>();
        const result = await runQuery(env, body, user.id, user.businessId);
        return json(result);
      }

      // -- RPC --
      if (url.pathname === "/rpc/generate_invoice_number" && req.method === "POST") {
        const user = await requireUser(req, env);
        if (!user) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const body = await req.json<any>();
        const row = await env.DB.prepare("SELECT COUNT(*) as c FROM invoices WHERE business_id = ?").bind(body.p_business_id).first<{ c: number }>();
        const n = (row?.c ?? 0) + 1;
        return json({ data: `INV-${String(n).padStart(4, "0")}`, error: null });
      }

      // -- ERP reference-number generators --
      // Format: YYYYMM0NN — e.g. 2025100NN for October 2025, 3-digit zero-padded
      // sequence reset implicitly per month (counts existing rows for that
      // table whose reference/number already starts with the YYYYMM prefix).
      if (url.pathname === "/rpc/generate_quote_reference" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const prefix = yyyymm();
        const row = await env.DB.prepare("SELECT COUNT(*) as c FROM sales_quotes WHERE reference LIKE ? AND business_id = ?").bind(`${prefix}%`, user.businessId).first<{ c: number }>();
        const n = (row?.c ?? 0) + 1;
        return json({ data: `${prefix}${String(n).padStart(3, "0")}`, error: null });
      }

      if (url.pathname === "/rpc/generate_sales_invoice_number" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const prefix = yyyymm();
        const row = await env.DB.prepare("SELECT COUNT(*) as c FROM sales_invoices WHERE number LIKE ? AND business_id = ?").bind(`${prefix}%`, user.businessId).first<{ c: number }>();
        const n = (row?.c ?? 0) + 1;
        return json({ data: `${prefix}${String(n).padStart(3, "0")}`, error: null });
      }

      if (url.pathname === "/rpc/generate_purchase_invoice_number" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const prefix = yyyymm();
        const row = await env.DB.prepare("SELECT COUNT(*) as c FROM purchase_invoices WHERE number LIKE ? AND business_id = ?").bind(`${prefix}%`, user.businessId).first<{ c: number }>();
        const n = (row?.c ?? 0) + 1;
        return json({ data: `PI${prefix}${String(n).padStart(3, "0")}`, error: null });
      }

      if (url.pathname === "/rpc/generate_receipt_reference" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const row = await env.DB.prepare("SELECT COUNT(*) as c FROM receipts WHERE business_id = ?").bind(user.businessId).first<{ c: number }>();
        const n = (row?.c ?? 0) + 1001;
        return json({ data: `1010${String(n).padStart(5, "0")}`, error: null });
      }

      if (url.pathname === "/rpc/generate_payment_reference" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const row = await env.DB.prepare("SELECT COUNT(*) as c FROM erp_payments WHERE business_id = ?").bind(user.businessId).first<{ c: number }>();
        const n = (row?.c ?? 0) + 1001;
        return json({ data: `2020${String(n).padStart(5, "0")}`, error: null });
      }

      // -- Convert a sales quote into a sales invoice --
      if (url.pathname === "/rpc/convert_quote_to_invoice" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const body = await req.json<{ quote_id: string; due_date?: string }>();
        const quote = await env.DB.prepare("SELECT * FROM sales_quotes WHERE id = ? AND business_id = ?").bind(body.quote_id, user.businessId).first<any>();
        if (!quote) return json({ data: null, error: { message: "Quote not found" } }, 404);
        const lineItems = (await env.DB.prepare("SELECT * FROM sales_quote_line_items WHERE quote_id = ? AND business_id = ? ORDER BY sort_order").bind(body.quote_id, user.businessId).all()).results as any[];

        const prefix = yyyymm();
        const countRow = await env.DB.prepare("SELECT COUNT(*) as c FROM sales_invoices WHERE number LIKE ? AND business_id = ?").bind(`${prefix}%`, user.businessId).first<{ c: number }>();
        const number = `${prefix}${String((countRow?.c ?? 0) + 1).padStart(3, "0")}`;

        const invoiceId = crypto.randomUUID();
        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO sales_invoices (
            id, number, customer_id, quote_id, issue_date, due_date, status, currency, notes,
            shipment_file_ref, port_of_loading, port_of_discharge, vessel, eta, hbl_no, shipper,
            consignee, notify_party, packages, weight_kg, container_no_size, volume_cbm, commodity_details,
            bank_account_id, created_by, created_at, business_id
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        ).bind(
          invoiceId, number, quote.customer_id, quote.id, now.slice(0, 10), body.due_date ?? null, "unpaid", quote.currency, quote.notes,
          quote.shipment_file_ref, quote.port_of_loading, quote.port_of_discharge, quote.vessel, quote.eta, quote.hbl_no, quote.shipper,
          quote.consignee, quote.notify_party, quote.packages, quote.weight_kg, quote.container_no_size, quote.volume_cbm, quote.commodity_details,
          quote.bank_account_id ?? null, user.id, now, user.businessId,
        ).run();

        for (const li of lineItems) {
          await env.DB.prepare(
            `INSERT INTO sales_invoice_line_items (id, invoice_id, description, quantity, unit_price, tax_rate_pct, amount, sort_order, created_at, business_id)
             VALUES (?,?,?,?,?,?,?,?,?,?)`
          ).bind(crypto.randomUUID(), invoiceId, li.description, li.quantity ?? 1, li.unit_price ?? li.amount, li.tax_rate_pct ?? 0, li.amount, li.sort_order, now, user.businessId).run();
        }

        await env.DB.prepare("UPDATE sales_quotes SET status = 'accepted', updated_at = ? WHERE id = ? AND business_id = ?").bind(now, quote.id, user.businessId).run();
        await writeAuditLog(env, "sales_quotes", quote.id, "update", user.id, "Converted to invoice");
        await writeAuditLog(env, "sales_invoices", invoiceId, "create", user.id, `Created from quote ${quote.reference}`);

        const invoice = await env.DB.prepare("SELECT * FROM sales_invoices WHERE id = ?").bind(invoiceId).first<any>();
        return json({ data: invoice, error: null });
      }

      // -- Convert a sales invoice back into a sales quote (duplicate as quote) --
      if (url.pathname === "/rpc/convert_invoice_to_quote" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ data: null, error: { message: "Not authenticated" } }, 401);
        const body = await req.json<{ invoice_id: string }>();
        const invoice = await env.DB.prepare("SELECT * FROM sales_invoices WHERE id = ? AND business_id = ?").bind(body.invoice_id, user.businessId).first<any>();
        if (!invoice) return json({ data: null, error: { message: "Invoice not found" } }, 404);
        const lineItems = (await env.DB.prepare("SELECT * FROM sales_invoice_line_items WHERE invoice_id = ? AND business_id = ? ORDER BY sort_order").bind(body.invoice_id, user.businessId).all()).results as any[];

        const prefix = yyyymm();
        const countRow = await env.DB.prepare("SELECT COUNT(*) as c FROM sales_quotes WHERE reference LIKE ? AND business_id = ?").bind(`${prefix}%`, user.businessId).first<{ c: number }>();
        const reference = `${prefix}${String((countRow?.c ?? 0) + 1).padStart(3, "0")}`;

        const quoteId = crypto.randomUUID();
        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO sales_quotes (
            id, reference, customer_id, issue_date, expiry_date, status, currency, notes,
            shipment_file_ref, port_of_loading, port_of_discharge, vessel, eta, hbl_no, shipper,
            consignee, notify_party, packages, weight_kg, container_no_size, volume_cbm, commodity_details,
            bank_account_id, created_by, created_at, business_id
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        ).bind(
          quoteId, reference, invoice.customer_id, now.slice(0, 10), null, "active", invoice.currency, invoice.notes,
          invoice.shipment_file_ref, invoice.port_of_loading, invoice.port_of_discharge, invoice.vessel, invoice.eta, invoice.hbl_no, invoice.shipper,
          invoice.consignee, invoice.notify_party, invoice.packages, invoice.weight_kg, invoice.container_no_size, invoice.volume_cbm, invoice.commodity_details,
          invoice.bank_account_id ?? null, user.id, now, user.businessId,
        ).run();

        for (const li of lineItems) {
          await env.DB.prepare(
            `INSERT INTO sales_quote_line_items (id, quote_id, description, quantity, unit_price, tax_rate_pct, amount, sort_order, created_at, business_id)
             VALUES (?,?,?,?,?,?,?,?,?,?)`
          ).bind(crypto.randomUUID(), quoteId, li.description, li.quantity ?? 1, li.unit_price ?? li.amount, li.tax_rate_pct ?? 0, li.amount, li.sort_order, now, user.businessId).run();
        }

        await writeAuditLog(env, "sales_invoices", invoice.id, "update", user.id, "Duplicated as new quote");
        await writeAuditLog(env, "sales_quotes", quoteId, "create", user.id, `Created from invoice ${invoice.number}`);

        const quote = await env.DB.prepare("SELECT * FROM sales_quotes WHERE id = ?").bind(quoteId).first<any>();
        return json({ data: quote, error: null });
      }

      // -- Document repository (R2-backed) --
      // Upload/download/delete are their own binary-friendly endpoints rather
      // than going through /query, since /query is JSON-only. Listing by
      // doc_type or customer_id still goes through the normal /query layer
      // (documents is in ALLOWED_TABLES) — these three just handle the bytes.
      if (url.pathname === "/documents/upload" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ error: "Not authenticated" }, 401);
        const form = await req.formData();
        const file = form.get("file");
        if (!(file instanceof File)) return json({ error: "file is required" }, 400);
        const title = String(form.get("title") || file.name);
        const docType = String(form.get("doc_type") || "other");
        const customerId = form.get("customer_id") ? String(form.get("customer_id")) : null;
        const quoteId = form.get("sales_quote_id") ? String(form.get("sales_quote_id")) : null;
        const invoiceId = form.get("sales_invoice_id") ? String(form.get("sales_invoice_id")) : null;
        const notes = form.get("notes") ? String(form.get("notes")) : null;

        const id = crypto.randomUUID();
        const r2Key = `documents/${id}-${file.name}`;
        await env.DOCS.put(r2Key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type || "application/octet-stream" },
        });
        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO documents (
            id, title, doc_type, customer_id, sales_quote_id, sales_invoice_id,
            r2_key, filename, content_type, size_bytes, notes, uploaded_by, created_at, business_id
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
        ).bind(id, title, docType, customerId, quoteId, invoiceId, r2Key, file.name, file.type || null, file.size, notes, user.id, now, user.businessId).run();

        const doc = await env.DB.prepare("SELECT * FROM documents WHERE id = ?").bind(id).first();
        return json({ data: doc, error: null });
      }

      if (/^\/documents\/[^/]+\/download$/.test(url.pathname) && req.method === "GET") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ error: "Not authenticated" }, 401);
        const id = url.pathname.split("/")[2];
        const doc = await env.DB.prepare("SELECT * FROM documents WHERE id = ? AND business_id = ?").bind(id, user.businessId).first<any>();
        if (!doc) return json({ error: "Document not found" }, 404);
        const obj = await env.DOCS.get(doc.r2_key);
        if (!obj) return json({ error: "File missing from storage" }, 404);
        return new Response(obj.body, {
          headers: {
            ...CORS,
            "Content-Type": doc.content_type || "application/octet-stream",
            "Content-Disposition": `attachment; filename="${String(doc.filename).replace(/"/g, "")}"`,
          },
        });
      }

      if (/^\/documents\/[^/]+$/.test(url.pathname) && req.method === "DELETE") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ error: "Not authenticated" }, 401);
        const id = url.pathname.split("/")[2];
        const doc = await env.DB.prepare("SELECT * FROM documents WHERE id = ? AND business_id = ?").bind(id, user.businessId).first<any>();
        if (!doc) return json({ error: "Document not found" }, 404);
        await env.DOCS.delete(doc.r2_key);
        await env.DB.prepare("DELETE FROM documents WHERE id = ?").bind(id).run();
        return json({ data: { id }, error: null });
      }

      // -- Branding logo (public GET, authenticated POST) --
      // Served from its own unauthenticated route (keyed by an unguessable
      // UUID business id, not sensitive) so <img src> works everywhere —
      // nav, login screen, invoice PDFs — without threading an auth header
      // through every consumer the way /documents/:id/download needs to.
      if (url.pathname === "/branding/logo" && req.method === "POST") {
        const user = await requireUserWithBusiness(req, env);
        if (!user?.businessId) return json({ error: "Not authenticated" }, 401);
        const form = await req.formData();
        const file = form.get("file");
        if (!(file instanceof File)) return json({ error: "file is required" }, 400);
        const r2Key = `branding/${user.businessId}`;
        await env.DOCS.put(r2Key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type || "application/octet-stream" },
        });
        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO business_logos (business_id, r2_key, content_type, updated_at) VALUES (?,?,?,?)
           ON CONFLICT(business_id) DO UPDATE SET r2_key = excluded.r2_key, content_type = excluded.content_type, updated_at = excluded.updated_at`
        ).bind(user.businessId, r2Key, file.type || "application/octet-stream", now).run();
        const logoUrl = `${url.origin}/branding/${user.businessId}/logo`;
        await env.DB.prepare("UPDATE businesses SET logo_url = ?, updated_at = ? WHERE id = ?").bind(logoUrl, now, user.businessId).run();
        return json({ data: { logo_url: logoUrl }, error: null });
      }

      if (/^\/branding\/[^/]+\/logo$/.test(url.pathname) && req.method === "GET") {
        const businessId = url.pathname.split("/")[2];
        const row = await env.DB.prepare("SELECT * FROM business_logos WHERE business_id = ?").bind(businessId).first<any>();
        if (!row) return json({ error: "No logo set" }, 404);
        const obj = await env.DOCS.get(row.r2_key);
        if (!obj) return json({ error: "File missing from storage" }, 404);
        return new Response(obj.body, {
          headers: { ...CORS, "Content-Type": row.content_type || "application/octet-stream", "Cache-Control": "public, max-age=300" },
        });
      }

      // -- Simulated edge functions (no auth required: mirrors Supabase anon-key functions) --
      if (url.pathname.startsWith("/functions/") && req.method === "POST") {
        const name = url.pathname.slice("/functions/".length);
        if (name === "get-public-invoice") {
          const body = await req.json<any>();
          const invoice = await env.DB.prepare(
            `SELECT id, invoice_number, status, issue_date, due_date, total, payment_description,
                    customer_phone, customer_email, business_id, mpesa_reference, paid_at
             FROM invoices WHERE id = ?`
          ).bind(body.invoice_id).first<any>();
          if (!invoice) return json({ error: "Invoice not found" }, 404);
          const business = await env.DB.prepare("SELECT business_name, logo_url FROM businesses WHERE id = ?").bind(invoice.business_id).first<any>();
          const mpesaConfig = await env.DB.prepare("SELECT shortcode FROM mpesa_configs WHERE business_id = ? AND is_active = 1").bind(invoice.business_id).first<any>();
          return json({
            invoice: {
              id: invoice.id, invoice_number: invoice.invoice_number, status: invoice.status,
              issue_date: invoice.issue_date, due_date: invoice.due_date, total: invoice.total,
              description: invoice.payment_description, customer_phone: invoice.customer_phone,
              mpesa_reference: invoice.mpesa_reference, paid_at: invoice.paid_at,
            },
            business: { name: business?.business_name ?? "Business", logo_url: business?.logo_url ?? null },
            paybill: mpesaConfig?.shortcode ?? null,
          });
        }
        if (name === "get-public-sales-invoice" || name === "get-public-sales-quote") {
          const body = await req.json<any>();
          const isQuote = name === "get-public-sales-quote";
          const docTable = isQuote ? "sales_quotes" : "sales_invoices";
          const itemsTable = isQuote ? "sales_quote_line_items" : "sales_invoice_line_items";
          const itemsFk = isQuote ? "quote_id" : "invoice_id";
          const doc = await env.DB.prepare(`SELECT * FROM ${docTable} WHERE id = ?`).bind(body.id).first<any>();
          if (!doc) return json({ error: "Not found" }, 404);
          const customer = await env.DB.prepare("SELECT * FROM customers WHERE id = ?").bind(doc.customer_id).first<any>();
          const { results: lineItems } = await env.DB.prepare(`SELECT * FROM ${itemsTable} WHERE ${itemsFk} = ? ORDER BY sort_order`).bind(doc.id).all();
          const company = await env.DB.prepare("SELECT * FROM companies WHERE business_id = ?").bind(doc.business_id).first<any>();
          let receipts: any[] = [];
          if (!isQuote) {
            const r = await env.DB.prepare("SELECT * FROM receipts WHERE invoice_id = ?").bind(doc.id).all();
            receipts = r.results as any[];
          }
          const account = doc.bank_account_id
            ? await env.DB.prepare("SELECT * FROM accounts WHERE id = ?").bind(doc.bank_account_id).first<any>()
            : null;
          return json({ doc, customer, lineItems, company, receipts, account });
        }
        const body = await req.json<any>().catch(() => ({}));
        return json(simulatedFunction(name, body));
      }

      return json({ error: "Not found" }, 404);
    } catch (err) {
      return json({ error: (err as Error).message }, 500);
    }
  },
};
