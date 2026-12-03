import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { supabase } from "@/lib/supabase";
import { CURRENCIES, Customer, SalesInvoice, Receipt, fmtMoney } from "@/lib/erp";

interface CustomerWithBalance extends Customer {
  invoiced: number;
  received: number;
  balance: number;
}

const emptyForm = { name: "", currency: "KES", billing_address: "", delivery_address: "", email: "", phone: "" };

const Customers = () => {
  const navigate = useNavigate();
  const [rows, setRows] = useState<CustomerWithBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: customers }, { data: invoices }, { data: receipts }] = await Promise.all([
      supabase.from("customers").select("*").order("name"),
      supabase.from("sales_invoices").select("id, customer_id, currency") as any,
      supabase.from("receipts").select("id, customer_id, amount") as any,
    ]);
    const invTotals = new Map<string, number>();
    // We only have ids/currency from invoices here — for a real total we'd need line items.
    // Keep this lightweight: load per-invoice totals via line items in one extra query.
    const { data: lineItems } = await supabase
      .from("sales_invoice_line_items")
      .select("invoice_id, quantity, unit_price, tax_rate_pct") as any;
    const invoiceAmount = new Map<string, number>();
    (lineItems ?? []).forEach((li: any) => {
      const amt = (li.quantity ?? 1) * (li.unit_price ?? 0) * (1 + (li.tax_rate_pct ?? 0) / 100);
      invoiceAmount.set(li.invoice_id, (invoiceAmount.get(li.invoice_id) ?? 0) + amt);
    });
    (invoices as SalesInvoice[] ?? []).forEach((inv: any) => {
      invTotals.set(inv.customer_id, (invTotals.get(inv.customer_id) ?? 0) + (invoiceAmount.get(inv.id) ?? 0));
    });
    const recvTotals = new Map<string, number>();
    (receipts as Receipt[] ?? []).forEach((r: any) => {
      if (!r.customer_id) return;
      recvTotals.set(r.customer_id, (recvTotals.get(r.customer_id) ?? 0) + (r.amount ?? 0));
    });
    const withBalance: CustomerWithBalance[] = (customers as Customer[] ?? []).map((c) => {
      const invoiced = invTotals.get(c.id) ?? 0;
      const received = recvTotals.get(c.id) ?? 0;
      return { ...c, invoiced, received, balance: invoiced - received };
    });
    setRows(withBalance);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((c) => [c.name, c.code, c.email, c.phone].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)));
  }, [rows, search]);

  const save = async () => {
    if (!form.name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    setSaving(true);
    const { error } = await supabase.from("customers").insert({
      name: form.name.trim(),
      code: null,
      currency: form.currency,
      billing_address: form.billing_address || null,
      delivery_address: form.delivery_address || null,
      email: form.email || null,
      phone: form.phone || null,
      credit_limit: null,
      credit_limit_currency: form.currency,
    } as any);
    setSaving(false);
    if (error) { toast({ title: "Couldn't save customer", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Customer added" });
    setForm(emptyForm);
    setOpen(false);
    load();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Customers</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading ? "Loading…" : `${rows.length} customer${rows.length !== 1 ? "s" : ""}`}
            </p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2 rounded-lg"><Plus className="h-4 w-4" /> Add Customer</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Add Customer</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div>
                  <Label>Currency</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                    {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div><Label>Billing Address</Label><Input value={form.billing_address} onChange={(e) => setForm({ ...form, billing_address: e.target.value })} /></div>
                <div><Label>Delivery Address</Label><Input value={form.delivery_address} onChange={(e) => setForm({ ...form, delivery_address: e.target.value })} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                  <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </header>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customers…" className="h-9 rounded-lg pl-10 text-sm" />
        </div>

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead className="text-right">AR Balance</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={5} className="h-28 text-center text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="h-28 text-center text-muted-foreground">
                  <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" /> No customers yet.
                </TableCell></TableRow>
              ) : filtered.map((c) => (
                <TableRow key={c.id} className="cursor-pointer hover:bg-muted/30" onClick={() => navigate(`/customers/${c.id}`)}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-muted-foreground">{c.code ?? "—"}</TableCell>
                  <TableCell>{c.currency}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtMoney(c.balance, c.currency)}</TableCell>
                  <TableCell>
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      c.balance <= 0 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}>{c.balance <= 0 ? "Settled" : c.received > 0 ? "Partial" : "Unpaid"}</span>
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

export default Customers;
