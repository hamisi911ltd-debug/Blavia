import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { supabase } from "@/lib/supabase";
import {
  Account, SalesInvoice, SalesInvoiceLineItem,
  Receipt, ErpPayment, fmtMoney, toBase, todayStr,
} from "@/lib/erp";

// Balance Sheet + P&L computed live from the ledger (accounts, receipts,
// payments, invoices) and converted to KES via exchange_rates — not stored
// snapshots, so the numbers can never drift from the underlying records.
// P&L "Income" is total invoiced revenue this month (no per-invoice revenue
// category exists in the schema, so there's no further income breakdown —
// documented as a known simplification in the README).
const ErpDashboard = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [salesLineItems, setSalesLineItems] = useState<SalesInvoiceLineItem[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [payments, setPayments] = useState<ErpPayment[]>([]);
  const [kesByAccount, setKesByAccount] = useState<Map<string, number>>(new Map());
  const [kesByInvoice, setKesByInvoice] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [plExpanded, setPlExpanded] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [{ data: accs }, { data: sInv }, { data: sLi }, { data: rcpts }, { data: pmts }] = await Promise.all([
        supabase.from("accounts").select("*").eq("is_archived", 0),
        supabase.from("sales_invoices").select("*"),
        supabase.from("sales_invoice_line_items").select("*"),
        supabase.from("receipts").select("*"),
        supabase.from("erp_payments").select("*"),
      ]);
      setAccounts((accs as Account[]) ?? []);
      setSalesInvoices((sInv as SalesInvoice[]) ?? []);
      setSalesLineItems((sLi as SalesInvoiceLineItem[]) ?? []);
      setReceipts((rcpts as Receipt[]) ?? []);
      setPayments((pmts as ErpPayment[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const receiptsByInvoice = useMemo(() => {
    const m = new Map<string, number>();
    receipts.forEach((r) => { if (r.invoice_id) m.set(r.invoice_id, (m.get(r.invoice_id) ?? 0) + r.amount); });
    return m;
  }, [receipts]);

  const salesInvoiceTotals = useMemo(() => {
    const m = new Map<string, number>();
    salesLineItems.forEach((li) => {
      const amt = li.quantity * li.unit_price * (1 + li.tax_rate_pct / 100);
      m.set(li.invoice_id, (m.get(li.invoice_id) ?? 0) + amt);
    });
    return m;
  }, [salesLineItems]);

  const accountBalances = useMemo(() => {
    const m = new Map<string, number>();
    accounts.forEach((a) => m.set(a.id, a.opening_balance ?? 0));
    receipts.forEach((r) => { if (r.account_id) m.set(r.account_id, (m.get(r.account_id) ?? 0) + r.amount); });
    payments.forEach((p) => { if (p.account_id) m.set(p.account_id, (m.get(p.account_id) ?? 0) - p.amount); });
    return m;
  }, [accounts, receipts, payments]);

  // Convert everything to KES.
  useEffect(() => {
    if (loading) return;
    (async () => {
      const asOf = todayStr();
      const accEntries = await Promise.all(accounts.map(async (a) => [a.id, await toBase(accountBalances.get(a.id) ?? 0, a.currency, asOf)] as const));
      setKesByAccount(new Map(accEntries));

      const invEntries = await Promise.all(salesInvoices.map(async (inv) => {
        const total = salesInvoiceTotals.get(inv.id) ?? 0;
        const paid = receiptsByInvoice.get(inv.id) ?? 0;
        const balance = total - paid;
        return [inv.id, await toBase(balance, inv.currency, asOf)] as const;
      }));
      setKesByInvoice(new Map(invEntries));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const cashTotal = [...kesByAccount.values()].reduce((s, v) => s + v, 0);
  const arTotal = [...kesByInvoice.values()].reduce((s, v) => s + Math.max(v, 0), 0);
  const assetsTotal = cashTotal + arTotal;

  // P&L for the current month, KES.
  const monthPrefix = todayStr().slice(0, 7);
  const incomeThisMonth = salesInvoices
    .filter((inv) => inv.issue_date?.startsWith(monthPrefix))
    .reduce((s, inv) => s + (salesInvoiceTotals.get(inv.id) ?? 0), 0); // approximated in invoice currency; see README gap
  const expensesByCategory = useMemo(() => {
    const m = new Map<string, number>();
    payments.filter((p) => p.category && p.date?.startsWith(monthPrefix)).forEach((p) => {
      m.set(p.category!, (m.get(p.category!) ?? 0) + p.amount);
    });
    return m;
  }, [payments, monthPrefix]);
  const expensesTotal = [...expensesByCategory.values()].reduce((s, v) => s + v, 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Dashboard</h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Live summary, converted to KES &middot; {loading ? "Loading…" : `as of ${todayStr()}`}</p>
        </header>

        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
          <Card className="rounded-xl border border-border p-3.5 shadow-card sm:p-5">
            <h2 className="mb-3 text-sm font-semibold">Balance Sheet</h2>
            <div className="space-y-3 text-sm">
              <div>
                <p className="mb-1 font-medium text-muted-foreground">Assets</p>
                {accounts.map((a) => (
                  <Link key={a.id} to="/accounts" className="flex justify-between rounded px-2 py-1 hover:bg-muted/40">
                    <span>{a.name} ({a.currency})</span>
                    <span className="tabular-nums">{fmtMoney(kesByAccount.get(a.id) ?? 0, "KES")}</span>
                  </Link>
                ))}
                <Link to="/invoices/erp" className="flex justify-between rounded px-2 py-1 font-medium hover:bg-muted/40">
                  <span>Accounts Receivable</span>
                  <span className="tabular-nums">{fmtMoney(arTotal, "KES")}</span>
                </Link>
                <div className="flex justify-between border-t border-border px-2 pt-2 font-bold">
                  <span>Total Assets</span><span className="tabular-nums">{fmtMoney(assetsTotal, "KES")}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="rounded-xl border border-border p-3.5 shadow-card sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Profit &amp; Loss — This Month</h2>
              <Link to="/reports" className="text-xs font-medium text-primary hover:underline">
                Full P&amp;L report
              </Link>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between rounded px-2 py-1">
                <span className="text-muted-foreground">Income</span>
                <span className="tabular-nums font-medium">{fmtMoney(incomeThisMonth, "KES")}</span>
              </div>
              <div className="flex justify-between rounded px-2 py-1">
                <span className="text-muted-foreground">Operating Expenses</span>
                <span className="tabular-nums font-medium">{fmtMoney(expensesTotal, "KES")}</span>
              </div>
              <div className="flex justify-between border-t-2 border-border px-2 pt-2 text-base font-bold">
                <span>Net Profit</span><span className="tabular-nums">{fmtMoney(incomeThisMonth - expensesTotal, "KES")}</span>
              </div>

              <button
                type="button"
                onClick={() => setPlExpanded((v) => !v)}
                className="flex w-full items-center gap-1 rounded px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground"
              >
                {plExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                {plExpanded ? "Hide" : "View"} expense breakdown
              </button>
              {plExpanded && (
                <div className="space-y-1 rounded-md bg-muted/30 p-2">
                  {[...expensesByCategory.entries()].map(([cat, amt]) => (
                    <Link key={cat} to="/payments" className="flex justify-between rounded px-2 py-1 text-xs hover:bg-muted/40">
                      <span>{cat}</span><span className="tabular-nums">{fmtMoney(amt, "KES")}</span>
                    </Link>
                  ))}
                  {expensesByCategory.size === 0 && <p className="px-2 py-1 text-xs text-muted-foreground">No categorized expenses this month.</p>}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
};

export default ErpDashboard;
