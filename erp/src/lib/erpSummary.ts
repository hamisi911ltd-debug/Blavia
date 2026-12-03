import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Account, SalesInvoice, SalesInvoiceLineItem, Receipt, ErpPayment, toBase, todayStr,
} from "@/lib/erp";

// Shared financial summary (cash, receivables, this-month P&L) used by every
// dashboard variant — extracted from the original Speedmove ErpDashboard so
// Retail/Restaurant/Services/Generic dashboards don't each recompute it.
export function useErpSummary() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [salesLineItems, setSalesLineItems] = useState<SalesInvoiceLineItem[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [payments, setPayments] = useState<ErpPayment[]>([]);
  const [kesByAccount, setKesByAccount] = useState<Map<string, number>>(new Map());
  const [kesByInvoice, setKesByInvoice] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);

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

  const monthPrefix = todayStr().slice(0, 7);
  const incomeThisMonth = salesInvoices
    .filter((inv) => inv.issue_date?.startsWith(monthPrefix))
    .reduce((s, inv) => s + (salesInvoiceTotals.get(inv.id) ?? 0), 0);

  const expensesByCategory = useMemo(() => {
    const m = new Map<string, number>();
    payments.filter((p) => p.category && p.date?.startsWith(monthPrefix)).forEach((p) => {
      m.set(p.category!, (m.get(p.category!) ?? 0) + p.amount);
    });
    return m;
  }, [payments, monthPrefix]);
  const expensesTotal = [...expensesByCategory.values()].reduce((s, v) => s + v, 0);

  const recentInvoices = useMemo(
    () => [...salesInvoices].sort((a, b) => (b.issue_date ?? "").localeCompare(a.issue_date ?? "")).slice(0, 5),
    [salesInvoices],
  );
  const unpaidInvoices = useMemo(
    () => salesInvoices.filter((inv) => inv.status !== "paid"),
    [salesInvoices],
  );

  return {
    loading, accounts, salesInvoices, receipts, payments,
    kesByAccount, kesByInvoice, salesInvoiceTotals, receiptsByInvoice,
    cashTotal, arTotal, assetsTotal, incomeThisMonth, expensesTotal, expensesByCategory,
    recentInvoices, unpaidInvoices,
  };
}
