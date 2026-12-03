import { useEffect, useMemo, useState } from "react";
import { Printer } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/lib/supabase";
import {
  Customer, SalesInvoice, SalesInvoiceLineItem, Receipt, ErpPayment, fmtDate, fmtMoney, todayStr,
} from "@/lib/erp";
import { printTableAsPdf } from "@/lib/exporters";

const AGE_BUCKETS = [
  { key: "0-30", label: "0-30 days", min: 0, max: 30 },
  { key: "31-60", label: "31-60 days", min: 31, max: 60 },
  { key: "61-90", label: "61-90 days", min: 61, max: 90 },
  { key: "90+", label: "90+ days", min: 91, max: Infinity },
];

const ErpReports = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [lineItems, setLineItems] = useState<SalesInvoiceLineItem[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [payments, setPayments] = useState<ErpPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [statementCustomerId, setStatementCustomerId] = useState("");
  const [from, setFrom] = useState(todayStr().slice(0, 8) + "01");
  const [to, setTo] = useState(todayStr());
  const [plFrom, setPlFrom] = useState(todayStr().slice(0, 8) + "01");
  const [plTo, setPlTo] = useState(todayStr());

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [{ data: custs }, { data: invs }, { data: li }, { data: rcpts }, { data: pmts }] = await Promise.all([
        supabase.from("customers").select("*").order("name"),
        supabase.from("sales_invoices").select("*"),
        supabase.from("sales_invoice_line_items").select("*"),
        supabase.from("receipts").select("*"),
        supabase.from("erp_payments").select("*"),
      ]);
      setCustomers((custs as Customer[]) ?? []);
      setInvoices((invs as SalesInvoice[]) ?? []);
      setLineItems((li as SalesInvoiceLineItem[]) ?? []);
      setReceipts((rcpts as Receipt[]) ?? []);
      setPayments((pmts as ErpPayment[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const invoiceTotals = useMemo(() => {
    const m = new Map<string, number>();
    lineItems.forEach((it) => { m.set(it.invoice_id, (m.get(it.invoice_id) ?? 0) + it.quantity * it.unit_price * (1 + it.tax_rate_pct / 100)); });
    return m;
  }, [lineItems]);

  const receiptsByInvoice = useMemo(() => {
    const m = new Map<string, number>();
    receipts.forEach((r) => { if (r.invoice_id) m.set(r.invoice_id, (m.get(r.invoice_id) ?? 0) + r.amount); });
    return m;
  }, [receipts]);

  const custMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  // Aged receivables
  const aged = useMemo(() => {
    const today = new Date();
    const buckets: Record<string, { customer: string; invoice: string; balance: number; currency: string; bucket: string }[]> = {};
    AGE_BUCKETS.forEach((b) => { buckets[b.key] = []; });
    invoices.forEach((inv) => {
      const total = invoiceTotals.get(inv.id) ?? 0;
      const paid = receiptsByInvoice.get(inv.id) ?? 0;
      const balance = total - paid;
      if (balance <= 0.01) return;
      const due = inv.due_date ? new Date(inv.due_date) : new Date(inv.issue_date);
      const days = Math.max(0, Math.floor((today.getTime() - due.getTime()) / 86400000));
      const bucket = AGE_BUCKETS.find((b) => days >= b.min && days <= b.max) ?? AGE_BUCKETS[AGE_BUCKETS.length - 1];
      buckets[bucket.key].push({ customer: custMap.get(inv.customer_id)?.name ?? "—", invoice: inv.number, balance, currency: inv.currency, bucket: bucket.label });
    });
    return buckets;
  }, [invoices, invoiceTotals, receiptsByInvoice, custMap]);

  const agedTotalsByBucket = AGE_BUCKETS.map((b) => ({
    ...b, total: aged[b.key].reduce((s, r) => s + r.balance, 0), count: aged[b.key].length,
  }));

  // Customer statement
  const statementRows = useMemo(() => {
    if (!statementCustomerId) return [];
    const rows: { date: string; type: string; ref: string; debit: number; credit: number }[] = [];
    invoices.filter((i) => i.customer_id === statementCustomerId && i.issue_date >= from && i.issue_date <= to).forEach((inv) => {
      rows.push({ date: inv.issue_date, type: "Invoice", ref: inv.number, debit: invoiceTotals.get(inv.id) ?? 0, credit: 0 });
    });
    receipts.filter((r) => r.customer_id === statementCustomerId && r.date >= from && r.date <= to).forEach((r) => {
      rows.push({ date: r.date, type: "Receipt", ref: r.reference, debit: 0, credit: r.amount });
    });
    rows.sort((a, b) => (a.date < b.date ? -1 : 1));
    let running = 0;
    return rows.map((r) => { running += r.debit - r.credit; return { ...r, running }; });
  }, [statementCustomerId, from, to, invoices, invoiceTotals, receipts]);

  // Profit & Loss — fully dynamic over [plFrom, plTo]: income is invoiced
  // revenue (by issue_date) in the range, expenses are categorized payments
  // (by date) in the range. Changing either bound re-derives everything.
  const plIncome = useMemo(() => {
    return invoices
      .filter((inv) => inv.issue_date >= plFrom && inv.issue_date <= plTo)
      .reduce((s, inv) => s + (invoiceTotals.get(inv.id) ?? 0), 0);
  }, [invoices, invoiceTotals, plFrom, plTo]);

  const plExpensesByCategory = useMemo(() => {
    const m = new Map<string, number>();
    payments
      .filter((p) => p.date >= plFrom && p.date <= plTo)
      .forEach((p) => { const cat = p.category ?? "Uncategorized"; m.set(cat, (m.get(cat) ?? 0) + p.amount); });
    return m;
  }, [payments, plFrom, plTo]);

  const plExpensesTotal = [...plExpensesByCategory.values()].reduce((s, v) => s + v, 0);

  const printPL = () => {
    printTableAsPdf({
      title: "Profit & Loss", subtitle: `${fmtDate(plFrom)} to ${fmtDate(plTo)}`,
      headers: ["Line", "Amount (KES)"],
      rows: [
        ["Income (Invoiced Revenue)", plIncome.toFixed(2)],
        ...[...plExpensesByCategory.entries()].map(([cat, amt]) => [`  Expense — ${cat}`, amt.toFixed(2)]),
        ["Total Operating Expenses", plExpensesTotal.toFixed(2)],
        ["Net Profit / (Loss)", (plIncome - plExpensesTotal).toFixed(2)],
      ],
    });
  };

  const printAged = () => {
    const rows = AGE_BUCKETS.flatMap((b) => aged[b.key].map((r) => [r.customer, r.invoice, r.bucket, fmtMoney(r.balance, r.currency)]));
    printTableAsPdf({ title: "Aged Receivables", subtitle: `As of ${fmtDate(todayStr())}`, headers: ["Customer", "Invoice", "Bucket", "Balance"], rows });
  };

  const printStatement = () => {
    const custName = custMap.get(statementCustomerId)?.name ?? "Customer";
    printTableAsPdf({
      title: `Statement — ${custName}`, subtitle: `${fmtDate(from)} to ${fmtDate(to)}`,
      headers: ["Date", "Type", "Reference", "Debit", "Credit", "Balance"],
      rows: statementRows.map((r) => [fmtDate(r.date), r.type, r.ref, r.debit ? r.debit.toFixed(2) : "", r.credit ? r.credit.toFixed(2) : "", r.running.toFixed(2)]),
    });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">{loading ? "Loading…" : "Customer statements, aged receivables, and more"}</p>
        </header>

        <Tabs defaultValue="aged">
          <TabsList>
            <TabsTrigger value="aged">Aged Receivables</TabsTrigger>
            <TabsTrigger value="statement">Customer Statement</TabsTrigger>
            <TabsTrigger value="pl">Profit &amp; Loss</TabsTrigger>
          </TabsList>

          <TabsContent value="aged" className="space-y-4">
            <div className="flex justify-end">
              <Button variant="outline" size="sm" className="gap-2" onClick={printAged}><Printer className="h-4 w-4" /> Print</Button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {agedTotalsByBucket.map((b) => (
                <Card key={b.key} className="rounded-xl border border-border p-4 shadow-card">
                  <p className="text-xs text-muted-foreground">{b.label}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">{fmtMoney(b.total, "KES")}</p>
                  <p className="text-[11px] text-muted-foreground">{b.count} invoice{b.count !== 1 ? "s" : ""}</p>
                </Card>
              ))}
            </div>
            <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
              <Table className="min-w-[560px]">
                <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Invoice</TableHead><TableHead>Bucket</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader>
                <TableBody>
                  {AGE_BUCKETS.flatMap((b) => aged[b.key]).length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">Nothing outstanding.</TableCell></TableRow>
                  ) : AGE_BUCKETS.flatMap((b) => aged[b.key]).map((r, i) => (
                    <TableRow key={i}>
                      <TableCell>{r.customer}</TableCell><TableCell>{r.invoice}</TableCell><TableCell>{r.bucket}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmtMoney(r.balance, r.currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="statement" className="space-y-4">
            <Card className="flex flex-wrap items-end gap-3 rounded-xl border border-border p-4 shadow-card">
              <div>
                <Label>Customer</Label>
                <select className="h-10 w-56 rounded-md border border-input bg-background px-3 text-sm" value={statementCustomerId} onChange={(e) => setStatementCustomerId(e.target.value)}>
                  <option value="">Select customer…</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
              <div><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
              <Button variant="outline" size="sm" className="gap-2" onClick={printStatement} disabled={!statementCustomerId}><Printer className="h-4 w-4" /> Print</Button>
            </Card>
            <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
              <Table className="min-w-[560px]">
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Reference</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader>
                <TableBody>
                  {!statementCustomerId ? (
                    <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">Select a customer to view their statement.</TableCell></TableRow>
                  ) : statementRows.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No transactions in this period.</TableCell></TableRow>
                  ) : statementRows.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell>{fmtDate(r.date)}</TableCell><TableCell>{r.type}</TableCell><TableCell>{r.ref}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.debit ? r.debit.toFixed(2) : ""}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.credit ? r.credit.toFixed(2) : ""}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">{r.running.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
          <TabsContent value="pl" className="space-y-4">
            <Card className="flex flex-wrap items-end gap-3 rounded-xl border border-border p-4 shadow-card">
              <div><Label>From</Label><Input type="date" value={plFrom} onChange={(e) => setPlFrom(e.target.value)} /></div>
              <div><Label>To</Label><Input type="date" value={plTo} onChange={(e) => setPlTo(e.target.value)} /></div>
              <Button variant="outline" size="sm" className="gap-2" onClick={printPL}><Printer className="h-4 w-4" /> Print</Button>
            </Card>
            <Card className="rounded-xl border border-border p-5 shadow-card">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between rounded px-2 py-1">
                  <span className="text-muted-foreground">Income (Invoiced Revenue)</span>
                  <span className="tabular-nums font-medium">{fmtMoney(plIncome, "KES")}</span>
                </div>
                <div className="border-t border-border pt-2">
                  <p className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Operating Expenses</p>
                  {[...plExpensesByCategory.entries()].map(([cat, amt]) => (
                    <div key={cat} className="flex justify-between rounded px-2 py-1 text-xs">
                      <span>{cat}</span><span className="tabular-nums">{fmtMoney(amt, "KES")}</span>
                    </div>
                  ))}
                  {plExpensesByCategory.size === 0 && <p className="px-2 py-1 text-xs text-muted-foreground">No categorized expenses in this period.</p>}
                  <div className="flex justify-between border-t border-border px-2 pt-2 font-bold">
                    <span>Total Expenses</span><span className="tabular-nums">{fmtMoney(plExpensesTotal, "KES")}</span>
                  </div>
                </div>
                <div className="flex justify-between border-t-2 border-border px-2 pt-2 text-base font-bold">
                  <span>Net Profit / (Loss)</span><span className="tabular-nums">{fmtMoney(plIncome - plExpensesTotal, "KES")}</span>
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
};

export default ErpReports;
