-- Speedmove ERP v4: give sales_quote_line_items the same quantity/unit_price/
-- tax_rate_pct structure sales_invoice_line_items already has, so quotes and
-- invoices use one consistent line-item shape (Description/Qty/Unit Price/
-- Tax Code/Tax Amount/Total) instead of quotes being a flat description+amount
-- row. Additive only — existing rows get quantity=1, unit_price=amount,
-- tax_rate_pct=0 as sane defaults (amount itself is untouched).
--
-- Re-running this against a DB that already has these columns will fail on
-- the duplicate-column error — that's the signal it already applied.

ALTER TABLE sales_quote_line_items ADD COLUMN quantity REAL NOT NULL DEFAULT 1;
ALTER TABLE sales_quote_line_items ADD COLUMN unit_price REAL NOT NULL DEFAULT 0;
ALTER TABLE sales_quote_line_items ADD COLUMN tax_rate_pct REAL NOT NULL DEFAULT 0;

UPDATE sales_quote_line_items SET unit_price = amount WHERE unit_price = 0 AND amount != 0;
