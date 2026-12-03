// Seed data for the local mock backend (see mockSupabase.ts). Produces one
// populated demo business so the app can be explored without a live Supabase
// project. Not used when VITE_USE_MOCK is unset — has no effect on the real app.

const DEMO_USER_ID = "demo-user-0001";
const DEMO_BUSINESS_ID = "demo-biz-0001";
export const DEMO_EMAIL = "demo@speedmove.test";
export const DEMO_PASSWORD = "Demo12345!";

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};
const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString();
};
const dateOnly = (iso: string) => iso.slice(0, 10);

let seq = 1;
const id = (prefix: string) => `${prefix}-${String(seq++).padStart(4, "0")}`;

export function buildSeed() {
  const business = {
    id: DEMO_BUSINESS_ID,
    business_name: "Wanjiru General Traders",
    business_category: "Retail & Trading",
    annual_turnover: 4200000,
    vat_registered: false,
    currency: "KES",
    alert_threshold: 20000,
    owner_id: DEMO_USER_ID,
    owner_email: DEMO_EMAIL,
    whatsapp_number: "+254712345678",
    logo_url: null,
    welcome_sent_at: daysAgo(40),
    street_address: "Kimathi Street, Shop 14",
    city: "Nairobi",
    county: "Nairobi",
    area: null,
    postal_code: "00100",
    cashflow_alert_sent_at: null,
    created_at: daysAgo(40),
    updated_at: daysAgo(1),
  };

  const profile = {
    id: DEMO_USER_ID,
    email: DEMO_EMAIL,
    full_name: "Jane Wanjiru",
    company_name: business.business_name,
    phone: business.whatsapp_number,
    role: "owner",
    business_id: DEMO_BUSINESS_ID,
    terms_accepted_at: daysAgo(40),
    created_at: daysAgo(40),
    updated_at: daysAgo(40),
  };

  const contacts = [
    { id: id("contact"), business_id: DEMO_BUSINESS_ID, name: "Mwangi Hardware Ltd", email: "accounts@mwangihardware.co.ke", phone: "+254722111222", kra_pin: "A001122334B", address: "Industrial Area, Nairobi", notes: null, created_at: daysAgo(35), updated_at: daysAgo(35) },
    { id: id("contact"), business_id: DEMO_BUSINESS_ID, name: "Nakuru Fresh Grocers", email: "procurement@nakurufresh.co.ke", phone: "+254733222333", kra_pin: "A002233445C", address: "Nakuru Town", notes: null, created_at: daysAgo(30), updated_at: daysAgo(30) },
    { id: id("contact"), business_id: DEMO_BUSINESS_ID, name: "Thika Road Builders", email: "finance@thikaroadbuilders.co.ke", phone: "+254744333444", kra_pin: "A003344556D", address: "Thika Road, Nairobi", notes: null, created_at: daysAgo(20), updated_at: daysAgo(20) },
    { id: id("contact"), business_id: DEMO_BUSINESS_ID, name: "Coast Traders Co.", email: "info@coasttraders.co.ke", phone: "+254755444555", kra_pin: null, address: "Mombasa", notes: "Pays via M-Pesa Till", created_at: daysAgo(15), updated_at: daysAgo(15) },
  ];

  const employees = [
    { id: id("emp"), business_id: DEMO_BUSINESS_ID, full_name: "Peter Omondi", email: "peter.omondi@wanjirutraders.co.ke", phone: "+254711222333", id_number: "28334455", kra_pin: "A112233445E", nssf_number: "NSSF0012233", nhif_number: "NHIF0098877", position: "Shop Manager", department: "Operations", basic_salary: 55000, allowances: { transport: 5000, housing: 10000 }, deductions: {}, bank_name: "Equity Bank", bank_account: "1234567890", mpesa_number: "+254711222333", payment_method: "mpesa", status: "active", hire_date: dateOnly(daysAgo(380)), created_at: daysAgo(380), updated_at: daysAgo(380) },
    { id: id("emp"), business_id: DEMO_BUSINESS_ID, full_name: "Grace Achieng", email: "grace.achieng@wanjirutraders.co.ke", phone: "+254722333444", id_number: "29445566", kra_pin: "A223344556F", nssf_number: "NSSF0023344", nhif_number: "NHIF0109988", position: "Cashier", department: "Sales", basic_salary: 32000, allowances: { transport: 3000 }, deductions: {}, bank_name: null, bank_account: null, mpesa_number: "+254722333444", payment_method: "mpesa", status: "active", hire_date: dateOnly(daysAgo(200)), created_at: daysAgo(200), updated_at: daysAgo(200) },
    { id: id("emp"), business_id: DEMO_BUSINESS_ID, full_name: "Samuel Kiptoo", email: "samuel.kiptoo@wanjirutraders.co.ke", phone: "+254733444555", id_number: "30556677", kra_pin: "A334455667G", nssf_number: "NSSF0034455", nhif_number: "NHIF0210099", position: "Delivery Driver", department: "Logistics", basic_salary: 28000, allowances: { transport: 2000 }, deductions: {}, bank_name: null, bank_account: null, mpesa_number: "+254733444555", payment_method: "mpesa", status: "active", hire_date: dateOnly(daysAgo(90)), created_at: daysAgo(90), updated_at: daysAgo(90) },
  ];

  // Invoices: a mix of paid, sent, overdue and draft so Receivables/Dashboard look real.
  const invoiceDefs = [
    { contact: 0, days: 25, due: 10, total: 186000, status: "paid", paidDaysAgo: 18 },
    { contact: 1, days: 20, due: 5, total: 94500, status: "paid", paidDaysAgo: 14 },
    { contact: 2, days: 12, due: -2, total: 254000, status: "overdue" },
    { contact: 3, days: 6, due: 9, total: 47500, status: "sent" },
    { contact: 0, days: 3, due: 12, total: 132000, status: "sent" },
    { contact: 1, days: 1, due: 15, total: 68000, status: "draft" },
  ];

  const invoices: any[] = [];
  const invoiceItems: any[] = [];
  invoiceDefs.forEach((def, i) => {
    const invId = id("inv");
    const issue = daysAgo(def.days);
    const due = daysFromNow(def.due);
    const vat = Math.round(def.total * 0.16 / 1.16);
    const subtotal = def.total - vat;
    invoices.push({
      id: invId,
      business_id: DEMO_BUSINESS_ID,
      contact_id: contacts[def.contact].id,
      invoice_number: `INV-${String(i + 1).padStart(4, "0")}`,
      issue_date: dateOnly(issue),
      due_date: dateOnly(due),
      status: def.status,
      subtotal,
      vat_amount: vat,
      vat_rate: 16,
      total: def.total,
      currency: "KES",
      customer_email: contacts[def.contact].email,
      customer_phone: contacts[def.contact].phone,
      notes: null,
      payment_method: def.status === "paid" ? "mpesa" : null,
      payment_description: null,
      mpesa_reference: def.status === "paid" ? `R${Math.floor(10000000 + Math.random() * 89999999)}` : null,
      sent_at: def.status === "draft" ? null : daysAgo(def.days - 1),
      paid_at: def.status === "paid" ? daysAgo((def as any).paidDaysAgo) : null,
      last_reminder_sent_at: def.status === "overdue" ? daysAgo(1) : null,
      needs_review: false,
      source: "app",
      created_at: issue,
      updated_at: issue,
    });
    invoiceItems.push({
      id: id("invitem"),
      business_id: DEMO_BUSINESS_ID,
      invoice_id: invId,
      description: "General merchandise supply",
      quantity: 1,
      unit_price: subtotal,
      vat_amount: vat,
      total: def.total,
      tax_code: "B",
      created_at: issue,
    });
  });

  // Transactions: income from paid invoices + a handful of expenses.
  const transactions = [
    { id: 1, business_id: DEMO_BUSINESS_ID, txn_type: "income", amount: 186000, category: "Sales Revenue", narration: "Invoice INV-0001 payment — Mwangi Hardware Ltd", txn_date: dateOnly(daysAgo(18)), status: "approved", input_source: "mpesa", created_at: daysAgo(18) },
    { id: 2, business_id: DEMO_BUSINESS_ID, txn_type: "income", amount: 94500, category: "Sales Revenue", narration: "Invoice INV-0002 payment — Nakuru Fresh Grocers", txn_date: dateOnly(daysAgo(14)), status: "approved", input_source: "mpesa", created_at: daysAgo(14) },
    { id: 3, business_id: DEMO_BUSINESS_ID, txn_type: "expense", amount: 65000, category: "Rent", narration: "Shop rent — Kimathi Street", txn_date: dateOnly(daysAgo(28)), status: "approved", input_source: "manual", created_at: daysAgo(28) },
    { id: 4, business_id: DEMO_BUSINESS_ID, txn_type: "expense", amount: 38000, category: "Inventory Purchases", narration: "Stock restock — general merchandise", txn_date: dateOnly(daysAgo(22)), status: "approved", input_source: "manual", created_at: daysAgo(22) },
    { id: 5, business_id: DEMO_BUSINESS_ID, txn_type: "expense", amount: 12500, category: "Utilities", narration: "KPLC + water bill", txn_date: dateOnly(daysAgo(10)), status: "approved", input_source: "manual", created_at: daysAgo(10) },
    { id: 6, business_id: DEMO_BUSINESS_ID, txn_type: "expense", amount: 9000, category: "Transport", narration: "Delivery fuel", txn_date: dateOnly(daysAgo(5)), status: "approved", input_source: "manual", created_at: daysAgo(5) },
    { id: 7, business_id: DEMO_BUSINESS_ID, txn_type: "expense", amount: 115000, category: "Payroll", narration: "Monthly payroll run — 3 staff", txn_date: dateOnly(daysAgo(3)), status: "approved", input_source: "payroll", created_at: daysAgo(3) },
  ];

  // Payroll: one completed run last month + payslips for all 3 employees.
  const runId = id("payrun");
  const payrollRuns = [{
    id: runId,
    business_id: DEMO_BUSINESS_ID,
    run_period: dateOnly(daysAgo(3)).slice(0, 7),
    run_type: "monthly",
    status: "completed",
    processed_date: dateOnly(daysAgo(3)),
    processed_by: DEMO_USER_ID,
    approved_at: daysAgo(3),
    approved_by: DEMO_USER_ID,
    mpesa_requested: true,
    total_gross: 115000,
    total_deductions: 18600,
    total_net: 96400,
    total_employer_contributions: 8400,
    notes: null,
    created_at: daysAgo(4),
  }];

  const payslips = employees.map((e) => {
    const gross = e.basic_salary + (Object.values(e.allowances || {}) as number[]).reduce((a, b) => a + b, 0);
    const paye = Math.round(gross * 0.15);
    const nssf = Math.min(2160, Math.round(gross * 0.06));
    const nhif = Math.round(gross * 0.0275);
    const housing = Math.round(gross * 0.015);
    const totalDeductions = paye + nssf + nhif + housing;
    const net = gross - totalDeductions;
    return {
      id: id("payslip"),
      business_id: DEMO_BUSINESS_ID,
      employee_id: e.id,
      payroll_run_id: runId,
      period_start: dateOnly(daysAgo(33)),
      period_end: dateOnly(daysAgo(3)),
      basic_salary: e.basic_salary,
      allowances: e.allowances,
      allowances_total: (Object.values(e.allowances || {}) as number[]).reduce((a, b) => a + b, 0),
      gross_pay: gross,
      paye,
      nssf_employee: nssf,
      nssf_employer: nssf,
      nhif_employee: nhif,
      nhif_employer: nhif,
      housing_levy: housing,
      housing_levy_employer: housing,
      tax_relief: 2400,
      taxable_income: gross - nssf,
      other_deductions: {},
      total_deductions: totalDeductions,
      net_pay: net,
      payment_method: "mpesa",
      payment_status: "paid",
      payment_reference: `R${Math.floor(10000000 + Math.random() * 89999999)}`,
      paid_at: daysAgo(3),
      failure_alerted_at: null,
      cotu_fund: 200,
      staff_welfare: 0,
      payslip_pdf_url: null,
      created_at: daysAgo(3),
      updated_at: daysAgo(3),
    };
  });

  // Scheduled / recurring expenses.
  const scheduledExpenses = [
    { id: id("sched"), business_id: DEMO_BUSINESS_ID, vendor: "Landlord — Kimathi Street", category: "Rent", amount: 65000, frequency: "monthly", next_due: dateOnly(daysFromNow(2)), last_paid_on: dateOnly(daysAgo(28)), status: "active", auto_post: false, payment_method: "bank", account_ref: null, notes: null, created_at: daysAgo(380), updated_at: daysAgo(28), created_by: DEMO_USER_ID, created_by_email: DEMO_EMAIL },
    { id: id("sched"), business_id: DEMO_BUSINESS_ID, vendor: "KPLC", category: "Utilities", amount: 12500, frequency: "monthly", next_due: dateOnly(daysFromNow(20)), last_paid_on: dateOnly(daysAgo(10)), status: "active", auto_post: false, payment_method: "mpesa", account_ref: null, notes: null, created_at: daysAgo(380), updated_at: daysAgo(10), created_by: DEMO_USER_ID, created_by_email: DEMO_EMAIL },
    { id: id("sched"), business_id: DEMO_BUSINESS_ID, vendor: "Safaricom Business Internet", category: "Utilities", amount: 4500, frequency: "monthly", next_due: dateOnly(daysFromNow(7)), last_paid_on: dateOnly(daysAgo(23)), status: "active", auto_post: false, payment_method: "mpesa", account_ref: null, notes: null, created_at: daysAgo(380), updated_at: daysAgo(23), created_by: DEMO_USER_ID, created_by_email: DEMO_EMAIL },
  ];

  // Payables owed by the business.
  const payments = [
    { id: 1, business_id: DEMO_BUSINESS_ID, payment_type: "payable", amount: 54000, narration: "Stock supplier — Thika Wholesalers", due_date: dateOnly(daysFromNow(6)), status: "pending", payment_method: null, reference_number: null, till_number: null, created_at: daysAgo(5) },
    { id: 2, business_id: DEMO_BUSINESS_ID, payment_type: "payable", amount: 18000, narration: "Shop fittings repair", due_date: dateOnly(daysFromNow(-3)), status: "pending", payment_method: null, reference_number: null, till_number: null, created_at: daysAgo(10) },
  ];

  // Assets & liabilities for the Balance Sheet.
  const assets = [
    { id: id("asset"), business_id: DEMO_BUSINESS_ID, name: "Shop fittings & shelving", category: "Equipment", value: 320000, acquired_on: dateOnly(daysAgo(380)), notes: null, created_at: daysAgo(380), updated_at: daysAgo(380) },
    { id: id("asset"), business_id: DEMO_BUSINESS_ID, name: "Delivery motorbike", category: "Vehicle", value: 180000, acquired_on: dateOnly(daysAgo(200)), notes: null, created_at: daysAgo(200), updated_at: daysAgo(200) },
    { id: id("asset"), business_id: DEMO_BUSINESS_ID, name: "Current inventory", category: "Inventory", value: 410000, acquired_on: dateOnly(daysAgo(5)), notes: null, created_at: daysAgo(5), updated_at: daysAgo(5) },
  ];
  const liabilities = [
    { id: id("liab"), business_id: DEMO_BUSINESS_ID, name: "Equity Bank asset loan", category: "Loan", value: 150000, due_on: dateOnly(daysFromNow(300)), notes: null, created_at: daysAgo(200), updated_at: daysAgo(200) },
    { id: id("liab"), business_id: DEMO_BUSINESS_ID, name: "Supplier credit — Thika Wholesalers", category: "Accounts Payable", value: 54000, due_on: dateOnly(daysFromNow(6)), notes: null, created_at: daysAgo(5), updated_at: daysAgo(5) },
  ];

  const categories = [
    { id: 1, business_id: DEMO_BUSINESS_ID, name: "Sales Revenue", type: "income", parent_category: null, description: null, is_active: true, created_at: daysAgo(380) },
    { id: 2, business_id: DEMO_BUSINESS_ID, name: "Rent", type: "expense", parent_category: "Operating", description: null, is_active: true, created_at: daysAgo(380) },
    { id: 3, business_id: DEMO_BUSINESS_ID, name: "Utilities", type: "expense", parent_category: "Operating", description: null, is_active: true, created_at: daysAgo(380) },
    { id: 4, business_id: DEMO_BUSINESS_ID, name: "Payroll", type: "expense", parent_category: "Staff", description: null, is_active: true, created_at: daysAgo(380) },
    { id: 5, business_id: DEMO_BUSINESS_ID, name: "Inventory Purchases", type: "expense", parent_category: "COGS", description: null, is_active: true, created_at: daysAgo(380) },
    { id: 6, business_id: DEMO_BUSINESS_ID, name: "Transport", type: "expense", parent_category: "Operating", description: null, is_active: true, created_at: daysAgo(380) },
  ];

  const taxRules = [
    { id: id("tax"), category: "All", tax_name: "VAT", tax_rate: 16, description: "Value Added Tax on standard-rated supplies", min_turnover: 5000000, max_turnover: null, applies_when: "turnover_above_or_vat", created_at: daysAgo(400) },
    { id: id("tax"), category: "All", tax_name: "Turnover Tax", tax_rate: 3, description: "Simplified tax for small businesses below the VAT threshold", min_turnover: null, max_turnover: 25000000, applies_when: "turnover_below", created_at: daysAgo(400) },
    { id: id("tax"), category: "All", tax_name: "Corporate Tax", tax_rate: 30, description: "Standard corporate income tax rate", min_turnover: null, max_turnover: null, applies_when: "always", created_at: daysAgo(400) },
    { id: id("tax"), category: "All", tax_name: "PAYE", tax_rate: 0, description: "Pay As You Earn — progressive employee income tax", min_turnover: null, max_turnover: null, applies_when: "always", created_at: daysAgo(400) },
  ];

  return {
    businesses: [business],
    profiles: [profile],
    contacts,
    employees,
    invoices,
    invoice_items: invoiceItems,
    transactions,
    payroll_runs: payrollRuns,
    payslips,
    scheduled_expenses: scheduledExpenses,
    payments,
    assets,
    liabilities,
    categories,
    tax_rules: taxRules,
  };
}

export const DEMO_IDS = { DEMO_USER_ID, DEMO_BUSINESS_ID };
