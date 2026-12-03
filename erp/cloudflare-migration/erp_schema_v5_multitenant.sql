-- Speedmove/Blavia ERP schema v5 — multi-business platform.
-- Additive only — see erp_schema.sql / v2 / v3 / v4 for prior passes.
--
-- 1) business_id on every ERP sales/accounting table that was previously
--    global (companies was a true singleton; customers/suppliers/accounts/
--    sales_quotes/sales_invoices/receipts/erp_payments/documents had no
--    tenant column at all). The Worker (workers/api.ts) now enforces these
--    server-side on every /query and /rpc call — this column is what it
--    enforces against.
-- 2) Industry/module-catalogue + onboarding-completion fields on businesses,
--    plus the extra profile fields that used to live only on the singleton
--    companies row (kra_pin/contact/bank details), so every business can
--    have its own, not one shared set.
-- 3) business_logos — one row per business for the public branding logo
--    endpoint (see workers/api.ts /branding/*).
--
-- SQLite/D1 has no "ADD COLUMN IF NOT EXISTS". Run this once; re-running
-- against a DB that already has these columns will fail on the duplicate-
-- column error, which is the signal it already applied — safe to ignore.

-- ---------------------------------------------------------------------------
-- businesses — industry catalogue + onboarding + profile fields formerly
-- only on the singleton `companies` row.
-- ---------------------------------------------------------------------------
ALTER TABLE businesses ADD COLUMN business_type TEXT;
ALTER TABLE businesses ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE businesses ADD COLUMN kra_pin TEXT;
ALTER TABLE businesses ADD COLUMN business_phone TEXT;
ALTER TABLE businesses ADD COLUMN business_email TEXT;
ALTER TABLE businesses ADD COLUMN website TEXT;
ALTER TABLE businesses ADD COLUMN bank_name TEXT;
ALTER TABLE businesses ADD COLUMN branch TEXT;
ALTER TABLE businesses ADD COLUMN kes_account TEXT;
ALTER TABLE businesses ADD COLUMN usd_account TEXT;
ALTER TABLE businesses ADD COLUMN swift_code TEXT;
ALTER TABLE businesses ADD COLUMN locations TEXT;

-- A business is "done onboarding" once it has picked a type and set
-- business_category (the pre-existing tax-regime field). Backfill existing
-- businesses that already finished the old (tax-only) onboarding so they
-- aren't forced back through the new wizard.
UPDATE businesses SET onboarding_completed = 1 WHERE business_category IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Sales/accounting tables — add business_id tenant column.
-- Existing rows (pre-launch dev/seed data) get NULL and become invisible
-- under the Worker's new per-business filtering until manually assigned —
-- same tradeoff documented in supabase-setup.sql's own backfill notes.
-- ---------------------------------------------------------------------------
ALTER TABLE companies ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_companies_business_id ON companies(business_id);

ALTER TABLE accounts ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_accounts_business_id ON accounts(business_id);

ALTER TABLE customers ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_customers_business_id ON customers(business_id);

ALTER TABLE suppliers ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_suppliers_business_id ON suppliers(business_id);

ALTER TABLE sales_quotes ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_sales_quotes_business_id ON sales_quotes(business_id);

ALTER TABLE sales_quote_line_items ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_sales_quote_line_items_business_id ON sales_quote_line_items(business_id);

ALTER TABLE sales_invoices ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_sales_invoices_business_id ON sales_invoices(business_id);

ALTER TABLE sales_invoice_line_items ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_sales_invoice_line_items_business_id ON sales_invoice_line_items(business_id);

ALTER TABLE purchase_invoices ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_purchase_invoices_business_id ON purchase_invoices(business_id);

ALTER TABLE purchase_invoice_line_items ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_purchase_invoice_line_items_business_id ON purchase_invoice_line_items(business_id);

ALTER TABLE receipts ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_receipts_business_id ON receipts(business_id);

ALTER TABLE erp_payments ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_erp_payments_business_id ON erp_payments(business_id);

ALTER TABLE documents ADD COLUMN business_id TEXT REFERENCES businesses(id);
CREATE INDEX IF NOT EXISTS idx_documents_business_id ON documents(business_id);

-- ---------------------------------------------------------------------------
-- business_logos — public branding logo, one per business (see
-- workers/api.ts POST /branding/logo + GET /branding/:businessId/logo).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS business_logos (
  business_id TEXT PRIMARY KEY REFERENCES businesses(id),
  r2_key TEXT NOT NULL,
  content_type TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
