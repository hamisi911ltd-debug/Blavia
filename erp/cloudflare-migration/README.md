# Supabase -> Cloudflare migration

Status: **dev-ready, not production-ready.** The frontend can now run entirely
against this Cloudflare backend (D1 + one Worker) with no Supabase project at
all — auth, every table the UI touches, and the RPC/edge-function calls it
makes all work. What's missing is specifically called out below; don't assume
anything here is hardened for real users or real money yet.

## What exists and is deployed

- **D1 database** `blavia` (37 tables: the 36 from `schema.sql`, which is
  mechanically generated from `src/lib/database.types.ts`, plus `auth_users`
  for credentials — Supabase kept its own users table in a schema the
  generator never saw). Applied to the real remote D1 instance.
- **One Worker**, `workers/api.ts`, deployed at
  `https://blavia-api.hamisi-911-ltd.workers.dev`, implementing:
  - **Auth** — hand-rolled, no third-party dependency: `/auth/signup`,
    `/auth/login`, and `/auth/login-step1` + `/auth/login-step2` (matching the
    frontend's existing two-step `authFlow.ts` contract). Passwords are
    PBKDF2-SHA256 hashed (100k iterations, random salt). Sessions are HS256
    JWTs (`JWT_SECRET` is set as a Worker secret, not in any file).
  - **Generic table API** — `POST /query` takes `{table, op, filters, payload,
    order, limit, range, single, maybeSingle, count}` and runs it as
    parameterized SQL against D1. This mirrors the Supabase-JS query builder
    shape closely enough that `src/lib/cloudflareClient.ts` can expose the
    *same* `.from().eq().order()...` interface the app already calls — almost
    nothing in `src/pages` or `src/components` had to change.
  - `POST /rpc/generate_invoice_number` and simulated versions of `chat`,
    `mpesa-stk-push`, `mpesa-b2c`, `mpesa-auth`, `mpesa-b2b`,
    `mpesa-c2b-register`, and a real `get-public-invoice` (reads D1 directly).
- **Frontend wiring** — `src/lib/supabase.ts` picks a backend via
  `VITE_BACKEND` (`mock` | `cloudflare` | unset-for-real-Supabase).
  `VITE_CLOUDFLARE_API_URL` points at the Worker. `cloudflareClient.ts` is the
  adapter; `authFlow.ts` now resolves its base URL generically instead of
  hardcoding Supabase's.

Verified end-to-end via curl against the live Worker: signup → the exact
`AuthContext.tsx` first-login sequence (check profile → insert business →
insert profile) → login-step1/step2 → session lookup. All pass.

## Known gaps — real, not cosmetic

| Area | State | Risk |
|---|---|---|
| **Per-business row scoping** | None. `/query` requires a valid JWT, but doesn't check that the caller's `business_id` matches the rows they're touching. | **Highest risk carried over from the original Supabase RLS gap** — a bug in a Worker caller (or malicious client) can read/write another business's rows. Must be closed before any real user data goes on this backend. |
| **login-step2 trust** | Accepts any 6-digit code for a given email — there's no real emailed OTP. step1 does check the password, so a wrong password never reaches step2. | Fine for solo/local development; not acceptable once anyone else can reach this Worker. |
| **JWT** | 30-day expiry, no refresh rotation, no revocation list. | Acceptable for dev; needs real session management before production. |
| **Edge functions** | Only `get-public-invoice` is real. `chat`, all `mpesa-*` calls return simulated/fake responses — same posture as the local mock, not real integrations. | None of these will do anything real (no money moves, no AI replies) until actually implemented. |
| **Storage** | `cloudflareClient.ts`'s storage stub returns a local blob URL, never persisted. Logo uploads won't survive a refresh. | Low — only affects the logo-upload feature. |
| **Realtime** | `.channel()` is a no-op, same as the mock. | Low — only affects the one employees-list live-reload subscription, which already degrades gracefully. |
| **n8n workflow** | Still only knows how to talk to Supabase. Untouched. | Out of scope until the automations are migrated too. |
| **Schema accuracy** | Still mechanically generated from TypeScript types — CHECK constraints, DEFAULT expressions, and generated columns from the real Postgres schema were never captured. | Low for dev; revisit if/when the original Supabase project is reachable again. |

## How to switch backends locally

```
# .env.local
VITE_BACKEND=cloudflare
VITE_CLOUDFLARE_API_URL=https://blavia-api.hamisi-911-ltd.workers.dev
```

Omit both (or set `VITE_USE_MOCK=true`) to go back to the in-browser mock.
Setting `VITE_BACKEND=supabase` with no mock flag targets the original
(currently unreachable) Supabase project.

## Recommended next steps, in order

1. **Close the per-business scoping gap** in `/query` — the single biggest
   thing standing between this and being safe for real data.
2. Decide what "real" looks like for `mpesa-*` and `chat` — right now they're
   simulated exactly like the mock backend was.
3. Port the remaining edge functions as real integrations are ready for them
   (eTIMS ones are gone — see the earlier removal — so it's 14 of the
   original 18 still to do for real, not 17).
4. Add refresh-token rotation / session revocation before any non-developer
   ever logs in against this.
5. Only then touch the n8n workflow, which still assumes Supabase.

---

## Speedmove ERP build (single-business freight-forwarding ERP pivot)

The app was pivoted from "Blavia" (generic SME finance tool) into a
single-business freight-forwarding ERP/accounting system for **Speedmove
Logistics**. This was additive: nothing in the original Blavia schema or
Worker routes above was removed, only extended.

### What was added

- **`erp_schema.sql`** — a new additive migration (applied to the same
  `blavia` D1 database, `--remote`, verified via
  `SELECT name FROM sqlite_master WHERE type='table'`): `companies` (singleton,
  seeded with "Speedmove Logistics" and blank pin/bank/contact fields — the
  real details are entered later via Settings → Company & FX Rates),
  `accounts`, `customers`, `suppliers`, `sales_quotes` +
  `sales_quote_line_items`, `sales_invoices` + `sales_invoice_line_items`,
  `purchase_invoices` + `purchase_invoice_line_items`, `receipts`,
  `erp_payments`, `exchange_rates` (seeded USD→KES ≈129, GBP→KES ≈164 —
  placeholder rates, edit them in Settings), `audit_log`. Also added a `role`
  column to `auth_users` (default `admin`).
  - **Naming note**: the new payments table is `erp_payments`, not
    `payments` — a legacy Blavia `payments` table already exists with a
    different shape, and `CREATE TABLE IF NOT EXISTS payments` would have
    silently kept the old one (this broke the first migration attempt; fixed
    before the final apply).
- **Worker (`workers/api.ts`)**: all new tables added to `ALLOWED_TABLES`;
  `AUDITED_TABLES` + `writeAuditLog()` write an `audit_log` row on every
  create/update/delete against sales_quotes, sales_invoices,
  purchase_invoices, receipts, erp_payments, and accounts; new RPCs
  `generate_quote_reference`, `generate_sales_invoice_number`,
  `generate_purchase_invoice_number`, `generate_receipt_reference`,
  `generate_payment_reference`, and `convert_quote_to_invoice` (copies
  customer/line items/freight fields, marks the quote `accepted`); quote
  auto-expiry is handled lazily in the `/query` select path for
  `sales_quotes` (no cron) — any `active` quote whose `expiry_date` has
  passed is flipped to `expired` and persisted the moment it's next read, so
  every list/detail view stays consistent; two new public (unauthenticated)
  function routes, `get-public-sales-invoice` / `get-public-sales-quote`,
  back the QR-code "scan to open" link printed on the PDF.
- **Frontend**: all new ERP pages live under `src/pages/erp/` — Dashboard,
  Customers (+ detail), Suppliers (+ detail), Accounts, Sales Quotes (list +
  form), Sales Invoices (list + standalone form + detail with receipts
  applied/balance), Purchase Invoices (list + form + detail), Receipts,
  Payments, Reports (Aged Receivables + Customer Statement tabs), Settings
  (Company profile + Exchange Rates), and a public read-only
  `PublicViewDocument` page at `/view-invoice/:id` and `/view-quote/:id`.
  `src/lib/erp.ts` holds shared types/formatters/FX conversion;
  `src/lib/invoicePdf.ts` is the dedicated print/PDF template (one
  parameterized function shared by quotes and invoices, following the same
  "open a window, write styled HTML, `window.print()`" technique as
  `exporters.ts`'s `printTableAsPdf`, no PDF library dependency beyond
  `qrcode` for the QR data URL). `src/lib/database.types.ts` got hand-written
  `Row`/`Insert`/`Update` entries for every new table so the existing
  Supabase-JS-shaped `supabase.from(...)` calls stay type-checked.
- **Branding**: theme retinted at its single source of truth
  (`src/index.css` CSS variables — `--primary`, `--accent`, `--ring`,
  `--sidebar-primary`, `--sidebar-ring`) to a red (`hsl(8 85% 51%)`, ≈`#EA3117`)
  sampled directly from the pixels of the real Speedmove logo at
  `public/branding/speedmove-logo.png`, rather than a guessed hex or an
  override per page. The sidebar logo (`SideNav.tsx`) and the invoice/quote
  PDF header both render that same file.
- **Navigation**: `SideNav.tsx` was rewritten around Sales / Purchases groups
  plus Accounts/Reports/Settings. Payroll, M-Pesa Setup, and Tax Center links
  were removed (files untouched, routes still reachable directly). The old
  Invoices/Receivables/Payables links were judged **fully superseded** by the
  new Sales Invoices / Purchase Invoices pages and removed from nav too — the
  old pages were kept reachable at `/invoices/legacy`, `/invoices/legacy/new`,
  `/invoices/legacy/:id` (`/receivables` and `/payables` routes are
  unchanged, just unlinked from nav) rather than deleted.

### Judgment calls made

- **Account balances**: `accounts.opening_balance` is the only balance column
  actually trusted. `current_balance` is recomputed live everywhere
  (Dashboard, Accounts page) as `opening_balance + Σreceipts − Σpayments`
  posted to that account, rather than relying on a stored running total that
  could drift. The stored `current_balance` column is still written on
  insert (equal to opening balance) but not subsequently maintained by the
  Worker — treat it as informational only until/unless a server-side ledger
  trigger is added.
- **Invoice status** (`unpaid` / `partially_paid` / `paid`) is computed
  client-side from `total` vs `Σreceipts` (`invoiceStatus()` in `erp.ts`), not
  trusted off the stored `status` column, which is only set to `unpaid` at
  creation time and never updated automatically when a receipt posts. Same
  pattern for purchase invoices vs payments.
- **P&L Income line** is a single "Invoiced Revenue" total for the current
  month — there's no per-invoice revenue category in the schema, so no
  further income breakdown is possible without a schema change. This is a
  real simplification, not full accrual P&L.
- **Reference number formats**: quotes/sales invoices use `YYYYMM0NN`
  (e.g. `202512001`), purchase invoices prefix that with `PI`, receipts and
  payments use a 9-digit running counter (`101001001` / `201001001` style)
  — these are reasonable reconstructions of the PRD's examples, not
  guaranteed byte-identical to a real prior system.
- **Quote auto-expiry**: implemented as a lazy read-path check (see above),
  not a Cron Trigger — simplest option with no `wrangler.toml` cron
  configuration needed. Tradeoff: a quote that nobody ever lists/opens again
  stays `active` in storage until it's queried.

### Known gaps / follow-ups for this build

| Area | State | Risk |
|---|---|---|
| **Stored invoice/account balances not server-maintained** | `sales_invoices.status`, `purchase_invoices.status`, and `accounts.current_balance` are written once and then left alone; every page that shows a live balance recomputes it client-side instead. | Low for a single-UI app like this one, but any future second client (a script, a different frontend) reading those columns directly will see stale values. |
| **No per-row audit diff** | `audit_log.summary` is a short human string ("Updated sales invoices"), not a before/after field diff. | Acceptable for "who touched what, when" but not a full change-history audit trail. |
| **Customer/Supplier credit limit, PIN fields** | Added to the schema (`customers.pin_no`, `credit_limit`) but not enforced or surfaced prominently in the UI beyond the PDF's "Cust PIN" line and the add-customer dialog's credit limit field — no credit-limit-exceeded warning anywhere yet. | Low — data model is ready, UI enforcement is a follow-up. |
| **Multi-currency FX is single-rate-per-day** | `exchange_rates` stores one rate per (from,to,date); reports take the most recent rate on/before the report date. No historical-rate audit or rate-source tracking. | Fine for a small operation; revisit if reporting needs point-in-time accuracy audited against a rate provider. |
| **Mobile responsiveness** | Every new page uses the same `AppShell`/`SideNav` responsive shell as the rest of the app (hamburger nav below `md:`), stacks forms to one column on small screens, and wraps every data table in a horizontally-scrollable container. No actual phone-width browser/devtools check was done — **no browser or computer-use tool was available in this session** — so this is CSS-class-level responsiveness, not visually verified. | Should be spot-checked at 375px before shipping to end users. |
| **PDF/print template visual QA** | Not opened in a real browser for this build either, for the same reason — the HTML/CSS was written carefully against the PRD's layout spec (header band, shipment details grid, line items, VAT summary + totals box, bank details, signatures, footer bar) but never rendered and eyeballed. | Open an invoice's "Print / PDF" action in a real browser before relying on it for a real customer-facing document. |
| **"Ferbil" branding sweep** | The original brief named the company "Ferbil Interfreight Limited"; a mid-task correction renamed it to "Speedmove Logistics" before anything with that name was deployed. The only places "Ferbil" was ever written were this build's first draft of `erp_schema.sql` (overwritten before the migration was applied — the live DB never saw "Ferbil") and the first draft of this README section (also rewritten). A repo-wide grep for "Ferbil" after this build found no remaining occurrences. | None — confirmed clean. |
| **Logo/theme are static, not re-derived automatically** | If the user supplies a different/updated logo file later, `companies.logo_url` must be repointed (Settings → Company & FX Rates) and the brand color in `src/index.css` re-sampled and hand-edited — there's no automatic "extract color from uploaded logo" pipeline. | Low — one-time manual step when the logo changes. |

### Verification performed for this build

- `npm run typecheck`, `npm test`, and `npm run build` all pass.
- `erp_schema.sql` applied to the real remote `blavia` D1 database;
  confirmed via `sqlite_master` table list (51 tables total) and a direct
  read of the seeded `companies` row (`Speedmove Logistics`, logo pointing at
  `/branding/speedmove-logo.png`, pin/bank fields `NULL` as intended).
- Worker redeployed twice (once for the ERP routes/audit log, once for the
  public quote/invoice view functions) — both deploys show a changed
  `Current Version ID` in the `wrangler deploy` output, not just "no errors".
- Full curl smoke test end-to-end: signup a throwaway test account → create
  a customer → create a sales quote with two line items → generate its
  reference via `/rpc/generate_quote_reference` → convert it to an invoice
  via `/rpc/convert_quote_to_invoice` → create a bank account → record a
  receipt against the invoice via `/rpc/generate_receipt_reference` +
  `/query` insert → confirmed `audit_log` rows were written for every one of
  those mutations. All test rows (receipt, invoice + line items, quote +
  line items, account, customer) and the throwaway `auth_users` row and its
  `audit_log` entries were deleted afterward — nothing left in `blavia`.
