import { useEffect, useMemo, useState } from "react";
import { Copy, Plus, Receipt as ReceiptIcon, Search } from "lucide-react";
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
import { Receipt, Customer, SalesInvoice, Account, CURRENCIES, fmtDate, fmtMoney, rpc, todayStr } from "@/lib/erp";

const Receipts = () => {
  const [rows, setRows] = useState<Receipt[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    date: todayStr(), customer_id: "", invoice_id: "", account_id: "", amount: "", currency: "KES", notes: "",
  });

  const load = async () => {
    setLoading(true);
    const [{ data: rcpts }, { data: custs }, { data: invs }, { data: accs }] = await Promise.all([
      supabase.from("receipts").select("*").order("date", { ascending: false }),
      supabase.from("customers").select("*").order("name"),
      supabase.from("sales_invoices").select("*"),
      supabase.from("accounts").select("*").eq("is_archived", 0),
    ]);
    setRows((rcpts as Receipt[]) ?? []);
    setCustomers((custs as Customer[]) ?? []);
    setInvoices((invs as SalesInvoice[]) ?? []);
    setAccounts((accs as Account[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const custMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const invMap = useMemo(() => new Map(invoices.map((i) => [i.id, i])), [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => [r.reference, custMap.get(r.customer_id ?? "")?.name].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)));
  }, [rows, search, custMap]);

  const customerInvoices = invoices.filter((i) => i.customer_id === form.customer_id);

  const save = async () => {
    if (!form.account_id || !form.amount) { toast({ title: "Account and amount are required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const reference = await rpc<string>("generate_receipt_reference");
      const { error } = await supabase.from("receipts").insert({
        reference, date: form.date, customer_id: form.customer_id || null, invoice_id: form.invoice_id || null,
        account_id: form.account_id, amount: Number(form.amount), currency: form.currency, notes: form.notes || null,
      } as any);
      if (error) throw new Error(error.message);
      toast({ title: "Receipt recorded", description: reference });
      setOpen(false);
      setForm({ date: todayStr(), customer_id: "", invoice_id: "", account_id: "", amount: "", currency: "KES", notes: "" });
      load();
    } catch (e: any) {
      toast({ title: "Couldn't record receipt", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const clone = async (r: Receipt) => {
    try {
      const reference = await rpc<string>("generate_receipt_reference");
      const { error } = await supabase.from("receipts").insert({
        reference, date: todayStr(), customer_id: r.customer_id, invoice_id: r.invoice_id,
        account_id: r.account_id, amount: r.amount, currency: r.currency, notes: r.notes,
      } as any);
      if (error) throw new Error(error.message);
      toast({ title: `Cloned as ${reference}` });
      load();
    } catch (e: any) {
      toast({ title: "Couldn't clone receipt", description: e.message, variant: "destructive" });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Receipts</h1>
            <p className="mt-1 text-sm text-muted-foreground">{loading ? "Loading…" : `${rows.length} receipt${rows.length !== 1 ? "s" : ""}`}</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm" className="gap-2 rounded-lg"><Plus className="h-4 w-4" /> Record Receipt</Button></DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Record Receipt</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
                <div>
                  <Label>Customer</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.customer_id}
                    onChange={(e) => setForm({ ...form, customer_id: e.target.value, invoice_id: "" })}>
                    <option value="">Unapplied / general</option>
                    {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Against Invoice</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.invoice_id}
                    onChange={(e) => setForm({ ...form, invoice_id: e.target.value })} disabled={!form.customer_id}>
                    <option value="">— none —</option>
                    {customerInvoices.map((i) => <option key={i.id} value={i.id}>{i.number}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Account *</Label>
                    <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.account_id} onChange={(e) => setForm({ ...form, account_id: e.target.value })}>
                      <option value="">Select account…</option>
                      {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <Label>Currency</Label>
                    <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                      {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div><Label>Amount *</Label><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
                <div><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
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
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search receipts…" className="h-9 rounded-lg pl-10 text-sm" />
        </div>

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <Table className="min-w-[680px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Reference</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead>
                <TableHead>Invoice</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                  <ReceiptIcon className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" /> No receipts yet.
                </TableCell></TableRow>
              ) : filtered.map((r) => (
                <TableRow key={r.id} className="hover:bg-muted/30">
                  <TableCell className="font-medium">{r.reference}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDate(r.date)}</TableCell>
                  <TableCell>{custMap.get(r.customer_id ?? "")?.name ?? "—"}</TableCell>
                  <TableCell>{invMap.get(r.invoice_id ?? "")?.number ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtMoney(r.amount, r.currency)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" title="Clone" onClick={() => clone(r)}><Copy className="h-4 w-4" /></Button>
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

export default Receipts;
