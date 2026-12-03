import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Plus, Printer, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/lib/supabase";
import { SalesInvoice, Customer, Receipt, fmtDate, fmtMoney, invoiceStatus, STATUS_BADGE, getCompany } from "@/lib/erp";
import { openInvoicePdf } from "@/lib/invoicePdf";
import { useAuth } from "@/contexts/AuthContext";

interface Row extends SalesInvoice { customer?: Customer; total: number; paid: number; status: ReturnType<typeof invoiceStatus> }

const SalesInvoices = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    const [{ data: invoices }, { data: customers }, { data: lineItems }, { data: receipts }] = await Promise.all([
      supabase.from("sales_invoices").select("*").order("created_at", { ascending: false }),
      supabase.from("customers").select("*"),
      supabase.from("sales_invoice_line_items").select("*"),
      supabase.from("receipts").select("*"),
    ]);
    const custMap = new Map((customers as Customer[] ?? []).map((c) => [c.id, c]));
    const totals = new Map<string, number>();
    (lineItems ?? []).forEach((li: any) => {
      const amt = (li.quantity ?? 1) * (li.unit_price ?? 0) * (1 + (li.tax_rate_pct ?? 0) / 100);
      totals.set(li.invoice_id, (totals.get(li.invoice_id) ?? 0) + amt);
    });
    const paidMap = new Map<string, number>();
    (receipts as Receipt[] ?? []).forEach((r) => { if (r.invoice_id) paidMap.set(r.invoice_id, (paidMap.get(r.invoice_id) ?? 0) + r.amount); });
    const withTotals: Row[] = (invoices as SalesInvoice[] ?? []).map((inv) => {
      const total = totals.get(inv.id) ?? 0;
      const paid = paidMap.get(inv.id) ?? 0;
      return { ...inv, customer: custMap.get(inv.customer_id), total, paid, status: invoiceStatus(total, paid) };
    });
    setRows(withTotals);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => [r.number, r.customer?.name, r.status].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)));
  }, [rows, search]);

  const printPdf = async (inv: Row) => {
    const [company, { data: lineItems }, { data: customer }, { data: receipts }] = await Promise.all([
      getCompany(),
      supabase.from("sales_invoice_line_items").select("*").eq("invoice_id", inv.id).order("sort_order"),
      supabase.from("customers").select("*").eq("id", inv.customer_id).single(),
      supabase.from("receipts").select("*").eq("invoice_id", inv.id),
    ]);
    await openInvoicePdf({
      kind: "invoice", company, customer: customer as Customer, doc: inv, lineItems: lineItems ?? [],
      receipts: receipts ?? [], preparedByName: profile?.full_name ?? user?.email ?? "",
    });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Sales Invoices</h1>
            <p className="mt-1 text-sm text-muted-foreground">{loading ? "Loading…" : `${rows.length} invoice${rows.length !== 1 ? "s" : ""}`}</p>
          </div>
          <Button size="sm" className="gap-2 rounded-lg" onClick={() => navigate("/invoices/erp/new")}>
            <Plus className="h-4 w-4" /> New Invoice
          </Button>
        </header>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoices…" className="h-9 rounded-lg pl-10 text-sm" />
        </div>

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Number</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="h-28 text-center text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="h-28 text-center text-muted-foreground">
                  <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" /> No invoices yet.
                </TableCell></TableRow>
              ) : filtered.map((inv) => (
                <TableRow key={inv.id} className="hover:bg-muted/30">
                  <TableCell className="cursor-pointer font-medium" onClick={() => navigate(`/invoices/erp/${inv.id}`)}>{inv.number}</TableCell>
                  <TableCell>{inv.customer?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDate(inv.issue_date)}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDate(inv.due_date)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtMoney(inv.total, inv.currency)}</TableCell>
                  <TableCell>
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${STATUS_BADGE[inv.status] ?? ""}`}>{inv.status.replace("_", " ")}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" title="Print / PDF" onClick={() => printPdf(inv)}><Printer className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </AppShell>
  );
};

export default SalesInvoices;
