-- D1 (SQLite) schema generated from src/lib/database.types.ts
-- Regenerated with correct NULL/NOT NULL per column (derived from the "| null"
-- suffix in each Row field) and foreign keys from each table's Relationships.
--
-- Differences from the original Postgres schema you still must account for in
-- application code, not here:
--   * No native UUID type: ids stored as TEXT, generated in the Worker (crypto.randomUUID()).
--   * No Row-Level Security: every business_id scoping check RLS used to do
--     must be re-implemented explicitly in each Worker route.
--   * No numeric/jsonb: amounts are REAL, JSON columns are TEXT (JSON.stringify/parse in code).
--   * No native triggers/sequences for invoice numbers etc. (see generate_invoice_number
--     in the Worker's application code, not here).
--   * CHECK constraints, DEFAULT expressions and generated columns from the real
--     Postgres schema are NOT captured here (TypeScript types don't carry them) —
--     this still needs a manual pass against the live schema once Supabase access
--     is restored (see README.md).

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS approval_logs (
  action TEXT NOT NULL,
  business_id TEXT,
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_address TEXT NOT NULL,
  new_category TEXT,
  previous_category TEXT,
  rejection_reason TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT,
  reviewed_via TEXT,
  txn_id TEXT,
  user_agent TEXT
);

CREATE TABLE IF NOT EXISTS assets (
  acquired_on TEXT,
  business_id TEXT,
  category TEXT,
  created_at TEXT,
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  notes TEXT,
  updated_at TEXT,
  value REAL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  action TEXT NOT NULL,
  business_id TEXT,
  details TEXT,
  id TEXT PRIMARY KEY,
  timestamp TEXT,
  user_id TEXT
);

CREATE TABLE IF NOT EXISTS balance_sheet (
  approval_status TEXT,
  approved_at TEXT,
  approved_by TEXT,
  business_id TEXT,
  created_at TEXT,
  current_assets REAL,
  current_liabilities REAL,
  fixed_assets REAL,
  id TEXT PRIMARY KEY,
  is_balanced INTEGER,
  long_term_liabilities REAL,
  owner_equity REAL,
  period_date TEXT NOT NULL,
  report_type TEXT,
  retained_earnings REAL,
  total_assets REAL,
  total_equity REAL,
  total_liabilities REAL
);

CREATE TABLE IF NOT EXISTS balance_snapshots (
  business_id TEXT,
  generated_at TEXT,
  generated_by TEXT,
  grants_received REAL,
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  loans_received REAL,
  loans_repaid REAL,
  net_profit REAL,
  pending_count REAL,
  rejected_count REAL,
  snapshot_date TEXT NOT NULL,
  total_expenses REAL,
  total_income REAL,
  total_transactions REAL
);

CREATE TABLE IF NOT EXISTS budgets (
  actual_amount REAL,
  budget_name TEXT NOT NULL,
  budget_period_end TEXT NOT NULL,
  budget_period_start TEXT NOT NULL,
  budgeted_amount REAL NOT NULL,
  business_id TEXT,
  category TEXT,
  created_at TEXT,
  created_by TEXT,
  id TEXT PRIMARY KEY,
  status TEXT,
  updated_at TEXT,
  variance_amount REAL,
  variance_percentage REAL
);

CREATE TABLE IF NOT EXISTS businesses (
  alert_threshold REAL,
  annual_turnover REAL,
  area TEXT,
  business_category TEXT,
  business_name TEXT NOT NULL,
  cashflow_alert_sent_at TEXT,
  city TEXT,
  county TEXT,
  created_at TEXT,
  currency TEXT,
  id TEXT PRIMARY KEY,
  logo_url TEXT,
  owner_email TEXT,
  owner_id TEXT,
  postal_code TEXT,
  street_address TEXT,
  updated_at TEXT,
  vat_registered INTEGER,
  welcome_sent_at TEXT,
  whatsapp_number TEXT
);

CREATE TABLE IF NOT EXISTS business_inbound_emails (
  alias TEXT NOT NULL,
  business_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  forwarding_verified INTEGER NOT NULL,
  id TEXT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS cashflow_forecasts (
  actual_expenses REAL,
  actual_income REAL,
  actual_net_cashflow REAL,
  alert_message TEXT,
  alert_threshold_breach INTEGER,
  business_id TEXT,
  confidence_level REAL,
  factors_applied TEXT,
  forecast_date TEXT NOT NULL,
  forecast_horizon TEXT,
  generated_at TEXT,
  id TEXT PRIMARY KEY,
  model_version TEXT,
  predicted_closing_balance REAL,
  predicted_expenses REAL,
  predicted_income REAL,
  predicted_net_cashflow REAL,
  prediction_method TEXT,
  variance_percentage REAL
);

CREATE TABLE IF NOT EXISTS cashflow_statement (
  business_id TEXT,
  closing_balance REAL,
  created_at TEXT,
  financing_cash_inflow REAL,
  financing_cash_outflow REAL,
  id TEXT PRIMARY KEY,
  investing_cash_inflow REAL,
  investing_cash_outflow REAL,
  net_change_in_cash REAL,
  net_financing_cashflow REAL,
  net_investing_cashflow REAL,
  net_operating_cashflow REAL,
  opening_balance REAL,
  operating_cash_inflow REAL,
  operating_cash_outflow REAL,
  period_end TEXT NOT NULL,
  period_start TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  business_id TEXT,
  created_at TEXT,
  description TEXT,
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  is_active INTEGER,
  name TEXT NOT NULL,
  parent_category TEXT,
  type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contacts (
  address TEXT,
  business_id TEXT,
  created_at TEXT,
  email TEXT,
  id TEXT PRIMARY KEY,
  kra_pin TEXT,
  name TEXT NOT NULL,
  notes TEXT,
  phone TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS dashboard_widgets (
  business_id TEXT,
  created_at TEXT,
  height REAL,
  id TEXT PRIMARY KEY,
  is_visible INTEGER,
  position_x REAL,
  position_y REAL,
  refresh_interval_seconds REAL,
  updated_at TEXT,
  user_id TEXT,
  widget_config TEXT,
  widget_type TEXT NOT NULL,
  width REAL
);

CREATE TABLE IF NOT EXISTS employees (
  allowances TEXT,
  bank_account TEXT,
  bank_name TEXT,
  basic_salary REAL,
  business_id TEXT,
  created_at TEXT,
  deductions TEXT,
  department TEXT,
  email TEXT,
  full_name TEXT NOT NULL,
  hire_date TEXT,
  id TEXT PRIMARY KEY,
  id_number TEXT,
  kra_pin TEXT,
  mpesa_number TEXT,
  nhif_number TEXT,
  nssf_number TEXT,
  payment_method TEXT,
  phone TEXT,
  position TEXT,
  status TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS etims_configs (
  branch_id TEXT,
  business_id TEXT,
  client_id TEXT,
  client_secret TEXT,
  cmc_key TEXT,
  created_at TEXT,
  device_serial TEXT,
  environment TEXT,
  error_message TEXT,
  id TEXT PRIMARY KEY,
  is_active INTEGER,
  kra_pin TEXT NOT NULL,
  last_initialized_at TEXT,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS etims_invoices (
  business_id TEXT,
  created_at TEXT,
  cuin TEXT,
  customer_name TEXT,
  customer_pin TEXT,
  etims_receipt_no TEXT,
  id TEXT PRIMARY KEY,
  invoice_id TEXT,
  invoice_number TEXT NOT NULL,
  qr_code TEXT,
  raw_request TEXT,
  raw_response TEXT,
  status TEXT,
  submitted_at TEXT,
  total_amount REAL,
  vat_amount REAL
);

CREATE TABLE IF NOT EXISTS etims_items (
  business_id TEXT,
  created_at TEXT,
  id TEXT PRIMARY KEY,
  item_code TEXT NOT NULL,
  item_name TEXT NOT NULL,
  tax_code TEXT,
  unit_price REAL
);

CREATE TABLE IF NOT EXISTS inbound_emails (
  attachment_filename TEXT,
  attachment_url TEXT,
  body_snippet TEXT,
  business_id TEXT,
  classification TEXT NOT NULL,
  created_at TEXT NOT NULL,
  from_email TEXT,
  id TEXT PRIMARY KEY,
  invoice_id TEXT,
  pending_match_id TEXT,
  provider_message_id TEXT NOT NULL,
  received_at TEXT,
  subject TEXT,
  to_email TEXT
);

CREATE TABLE IF NOT EXISTS invoice_items (
  business_id TEXT,
  created_at TEXT,
  description TEXT NOT NULL,
  id TEXT PRIMARY KEY,
  invoice_id TEXT,
  quantity REAL,
  tax_code TEXT,
  total REAL,
  unit_price REAL,
  vat_amount REAL
);

CREATE TABLE IF NOT EXISTS invoice_queue (
  action TEXT,
  attempts REAL,
  business_id TEXT,
  contact_id TEXT,
  created_at TEXT,
  error_message TEXT,
  id TEXT PRIMARY KEY,
  invoice_id TEXT,
  processed_at TEXT,
  scheduled_at TEXT,
  status TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS invoices (
  business_id TEXT,
  contact_id TEXT,
  created_at TEXT,
  cuin TEXT,
  currency TEXT,
  customer_email TEXT,
  customer_phone TEXT,
  due_date TEXT,
  etims_alerted_at TEXT,
  etims_receipt_no TEXT,
  etims_status TEXT,
  etims_submitted_at TEXT,
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL,
  issue_date TEXT,
  last_reminder_sent_at TEXT,
  mpesa_reference TEXT,
  needs_review INTEGER NOT NULL,
  notes TEXT,
  paid_at TEXT,
  payment_description TEXT,
  payment_method TEXT,
  sent_at TEXT,
  source TEXT NOT NULL,
  status TEXT,
  subtotal REAL,
  total REAL,
  updated_at TEXT,
  vat_amount REAL,
  vat_rate REAL
);

CREATE TABLE IF NOT EXISTS liabilities (
  business_id TEXT,
  category TEXT,
  created_at TEXT,
  due_on TEXT,
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  notes TEXT,
  updated_at TEXT,
  value REAL
);

CREATE TABLE IF NOT EXISTS mpesa_configs (
  account_name TEXT,
  b2c_initiator_name TEXT,
  b2c_security_credential TEXT,
  b2c_shortcode TEXT,
  business_id TEXT,
  c2b_registered INTEGER,
  c2b_registered_at TEXT,
  consumer_key TEXT NOT NULL,
  consumer_secret TEXT NOT NULL,
  created_at TEXT,
  environment TEXT,
  id TEXT PRIMARY KEY,
  is_active INTEGER,
  passkey TEXT NOT NULL,
  shortcode TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS mpesa_transactions (
  account_reference TEXT,
  amount REAL NOT NULL,
  business_id TEXT,
  checkout_request_id TEXT,
  created_at TEXT,
  id TEXT PRIMARY KEY,
  invoice_id TEXT,
  merchant_request_id TEXT,
  mpesa_receipt_number TEXT,
  phone_number TEXT,
  raw_callback TEXT,
  result_code TEXT,
  result_desc TEXT,
  status TEXT,
  transaction_desc TEXT,
  transaction_type TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS payments (
  amount REAL NOT NULL,
  b2b_initiated_at TEXT,
  b2b_reference TEXT,
  b2b_result TEXT,
  business_id TEXT,
  created_at TEXT,
  created_by_email TEXT,
  due_date TEXT,
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  last_reminder_sent_at TEXT,
  narration TEXT,
  paid_date TEXT,
  payment_method TEXT,
  payment_type TEXT,
  receipt_path TEXT,
  reference_number TEXT,
  status TEXT,
  till_number TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS payroll (
  allowances REAL,
  basic_salary REAL,
  business_id TEXT,
  created_at TEXT,
  created_by_email TEXT,
  employee_id TEXT,
  gross_pay REAL,
  id TEXT PRIMARY KEY,
  net_pay REAL,
  nhif REAL,
  notes TEXT,
  nssf REAL,
  other_deductions REAL,
  pay_date TEXT,
  pay_period_end TEXT,
  pay_period_start TEXT,
  paye REAL,
  status TEXT,
  total_deductions REAL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS payroll_runs (
  approved_at TEXT,
  approved_by TEXT,
  business_id TEXT,
  created_at TEXT,
  etims_requested INTEGER,
  etims_synced INTEGER,
  id TEXT PRIMARY KEY,
  mpesa_requested INTEGER,
  notes TEXT,
  processed_by TEXT,
  processed_date TEXT,
  run_period TEXT NOT NULL,
  run_type TEXT,
  status TEXT,
  total_deductions REAL,
  total_employer_contributions REAL,
  total_gross REAL,
  total_net REAL
);

CREATE TABLE IF NOT EXISTS payroll_settings (
  business_id TEXT,
  description TEXT,
  effective_date TEXT,
  id TEXT PRIMARY KEY,
  is_active INTEGER,
  setting_key TEXT NOT NULL,
  setting_value TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS payslips (
  allowances TEXT,
  allowances_total REAL,
  basic_salary REAL NOT NULL,
  business_id TEXT,
  cotu_fund REAL,
  created_at TEXT,
  employee_id TEXT,
  failure_alerted_at TEXT,
  gross_pay REAL NOT NULL,
  housing_levy REAL,
  housing_levy_employer REAL,
  id TEXT PRIMARY KEY,
  net_pay REAL NOT NULL,
  nhif_employee REAL,
  nhif_employer REAL,
  nssf_employee REAL,
  nssf_employer REAL,
  other_deductions TEXT,
  paid_at TEXT,
  paye REAL,
  payment_method TEXT,
  payment_reference TEXT,
  payment_status TEXT,
  payroll_run_id TEXT,
  payslip_pdf_url TEXT,
  period_end TEXT NOT NULL,
  period_start TEXT NOT NULL,
  staff_welfare REAL,
  tax_relief REAL,
  taxable_income REAL,
  total_deductions REAL NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS pending_matches (
  bill_ref_number TEXT,
  business_id TEXT,
  created_at TEXT NOT NULL,
  first_name TEXT,
  id TEXT PRIMARY KEY,
  match_status TEXT NOT NULL,
  matched_invoice_id TEXT,
  msisdn TEXT,
  source TEXT NOT NULL,
  trans_amount REAL NOT NULL,
  trans_id TEXT NOT NULL,
  trans_time TEXT,
  transaction_type TEXT
);

CREATE TABLE IF NOT EXISTS pnl_snapshots (
  business_id TEXT NOT NULL,
  company_type TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  gross_profit REAL NOT NULL,
  id TEXT PRIMARY KEY,
  net_profit REAL NOT NULL,
  operating_profit REAL NOT NULL,
  period TEXT NOT NULL,
  profit_before_tax REAL NOT NULL,
  tax_expense REAL NOT NULL,
  total_cogs REAL NOT NULL,
  total_finance_costs REAL NOT NULL,
  total_opex REAL NOT NULL,
  total_revenue REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  business_id TEXT,
  company_name TEXT,
  created_at TEXT,
  email TEXT,
  full_name TEXT,
  id TEXT PRIMARY KEY,
  phone TEXT,
  role TEXT,
  terms_accepted_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS scheduled_expenses (
  account_ref TEXT,
  amount REAL NOT NULL,
  auto_post INTEGER NOT NULL,
  business_id TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT,
  created_by_email TEXT,
  frequency TEXT NOT NULL,
  id TEXT PRIMARY KEY,
  last_paid_on TEXT,
  next_due TEXT NOT NULL,
  notes TEXT,
  payment_method TEXT,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  vendor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tax_rules (
  applies_when TEXT,
  category TEXT NOT NULL,
  created_at TEXT,
  description TEXT,
  id TEXT PRIMARY KEY,
  max_turnover REAL,
  min_turnover REAL,
  tax_name TEXT NOT NULL,
  tax_rate REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  ai_reasoning TEXT,
  amount REAL NOT NULL,
  approved_at TEXT,
  approved_by TEXT,
  business_id TEXT,
  business_name TEXT,
  category TEXT,
  confidence REAL,
  created_at TEXT,
  created_by TEXT,
  created_by_email TEXT,
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  input_source TEXT,
  narration TEXT,
  notes TEXT,
  processed_at TEXT,
  ref_number TEXT,
  source_bank TEXT,
  status TEXT,
  submitted_by TEXT,
  txn_date TEXT,
  txn_id TEXT,
  txn_type TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS waitlist_entries (
  business_name TEXT NOT NULL,
  created_at TEXT,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  id TEXT PRIMARY KEY,
  industry TEXT,
  ip_address TEXT NOT NULL,
  message TEXT,
  phone TEXT,
  referral_source TEXT,
  status TEXT,
  team_size TEXT,
  updated_at TEXT,
  user_agent TEXT,
  user_id TEXT,
  waitlist_position REAL
);

