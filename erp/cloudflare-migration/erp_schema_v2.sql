-- Speedmove ERP schema v2 — additive migration on top of erp_schema.sql.
-- 1) Real bank detail fields on accounts, so Bank & Cash Accounts can show
--    genuinely different bank accounts (not just a name/currency/balance).
-- 2) A nullable bank_account_id on sales_quotes/sales_invoices so each quote
--    or invoice can say which specific account the customer should remit to.
-- Columns are nullable — cash accounts and existing rows are unaffected.
-- SQLite/D1 has no "ADD COLUMN IF NOT EXISTS"; guard each with a
-- PRAGMA-based check isn't available in plain SQL either, so this file is
-- meant to be run once. Re-running it against a DB that already has these
-- columns will fail on the duplicate-column error, which is the signal that
-- the migration already applied — that is expected and safe to ignore.

ALTER TABLE accounts ADD COLUMN bank_name TEXT;
ALTER TABLE accounts ADD COLUMN branch TEXT;
ALTER TABLE accounts ADD COLUMN account_number TEXT;
ALTER TABLE accounts ADD COLUMN swift_code TEXT;

ALTER TABLE sales_quotes ADD COLUMN bank_account_id TEXT REFERENCES accounts(id);
ALTER TABLE sales_invoices ADD COLUMN bank_account_id TEXT REFERENCES accounts(id);
