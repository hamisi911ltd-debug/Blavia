import { useEffect, useMemo, useState } from "react";
import { Copy, CreditCard, Plus, Search } from "lucide-react";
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
import { ErpPayment, Account, CURRENCIES, fmtDate, fmtMoney, rpc, todayStr } from "@/lib/erp";

const EXPENSE_CATEGORIES = ["Bank charges", "Subscriptions", "Office supplies", "Rent", "Utilities", "Fuel", "Transport", "Other"];

// Supplier/purchase-invoice payments were removed along with the Purchases
// module (the business has no suppliers). This page now only records
// general operating expenses against a category — still needed to feed
// the P&L's Operating Expenses figure.
const ErpPayments = () => {
  const [rows, setRows] = useState<ErpPayment[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    date: todayStr(), account_id: "", amount: "", currency: "KES", notes: "", category: "",
  });

  const load = async () => {
    setLoading(true);
    const [{ data: pmts }, { data: accs }] = await Promise.all([
      supabase.from("erp_payments").select("*").order("date", { ascending: false }),
      supabase.from("accounts").select("*").eq("is_archived", 0),
    ]);
    setRows((pmts as ErpPayment[]) ?? []);
    setAccounts((accs as Account[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((p) => [p.reference, p.category, p.notes].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)));
  }, [rows, search]);

  const save = async () => {
    if (!form.account_id || !form.amount) { toast({ title: "Account and amount are required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const reference = await rpc<string>("generate_payment_reference");
      const { error } = await supabase.from("erp_payments").insert({
        reference, date: form.date,
        account_id: form.account_id, amount: Number(form.amount), currency: form.currency, notes: form.notes || null,
        category: form.category || "Other",
      } as any);
      if (error) throw new Error(error.message);
      toast({ title: "Payment recorded", description: reference });
      setOpen(false);
      setForm({ date: todayStr(), account_id: "", amount: "", currency: "KES", notes: "", category: "" });
      load();
    } catch (e: any) {
      toast({ title: "Couldn't record payment", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const clone = async (p: ErpPayment) => {
    try {
      const reference = await rpc<string>("generate_payment_reference");
      const { error } = await supabase.from("erp_payments").insert({
        reference, date: todayStr(),
        account_id: p.account_id, amount: p.amount, currency: p.currency, notes: p.notes, category: p.category,
      } as any);
      if (error) throw new Error(error.message);
      toast({ title: `Cloned as ${reference}` });
      load();
    } catch (e: any) {
      toast({ title: "Couldn't clone payment", description: e.message, variant: "destructive" });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Payments</h1>
            <p className="mt-1 text-sm text-muted-foreground">{loading ? "Loading…" : `${rows.length} payment${rows.length !== 1 ? "s" : ""}`}</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm" className="gap-2 rounded-lg"><Plus className="h-4 w-4" /> Record Payment</Button></DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Record Payment</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
                <div>
                  <Label>Expense Category</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="">Select category…</option>
                    {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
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
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search payments…" className="h-9 rounded-lg pl-10 text-sm" />
        </div>

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <Table className="min-w-[680px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Reference</TableHead><TableHead>Date</TableHead><TableHead>Category</TableHead>
                <TableHead>Notes</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                  <CreditCard className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" /> No payments yet.
                </TableCell></TableRow>
              ) : filtered.map((p) => (
                <TableRow key={p.id} className="hover:bg-muted/30">
                  <TableCell className="font-medium">{p.reference}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDate(p.date)}</TableCell>
                  <TableCell>{p.category ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{p.notes ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtMoney(p.amount, p.currency)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" title="Clone" onClick={() => clone(p)}><Copy className="h-4 w-4" /></Button>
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

export default ErpPayments;
