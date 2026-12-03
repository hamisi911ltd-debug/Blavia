-- Speedmove ERP v3: document repository (R2-backed file storage + D1 metadata).
-- Additive only — see erp_schema.sql / erp_schema_v2.sql for prior passes.
--
-- Files themselves live in the R2 bucket bound as DOCS (see wrangler.toml);
-- this table is just the metadata/index row so the frontend can browse by
-- doc_type ("Documents" page) or by customer_id ("Attachments" tab on
-- Customer Detail) without listing the bucket directly.

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  customer_id TEXT REFERENCES customers(id),
  sales_quote_id TEXT REFERENCES sales_quotes(id),
  sales_invoice_id TEXT REFERENCES sales_invoices(id),
  r2_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT,
  size_bytes INTEGER,
  notes TEXT,
  uploaded_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_documents_doc_type ON documents(doc_type);
CREATE INDEX IF NOT EXISTS idx_documents_customer_id ON documents(customer_id);
