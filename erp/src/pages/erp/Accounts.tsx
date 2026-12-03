import { useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, Landmark, Pencil, Plus } from "lucide-react";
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
import { CURRENCIES, Account, Receipt, ErpPayment, fmtMoney, fmtDate } from "@/lib/erp";

// Account balance model (documented here since this is a judgment call the
// PRD left open): current_balance = opening_balance, kept in sync by adding
// every receipt posted to the account and subtracting every payment posted
// to it. We don't trust a stored running total blindly — this page
// recomputes it live from receipts+payments each load so it can never drift,
// and only falls back to the stored opening_balance column for accounts with
// no transactions yet.
const Accounts = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [payments, setPayments] = useState<ErpPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const emptyForm = { name: "", currency: "KES", opening_balance: "0", bank_name: "", branch: "", account_number: "", swift_code: "" };
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: accs }, { data: rcpts }, { data: pmts }] = await Promise.all([
      supabase.from("accounts").select("*").order("name"),
      supabase.from("receipts").select("*"),
      supabase.from("erp_payments").select("*"),
    ]);
    setAccounts((accs as Account[]) ?? []);
    setReceipts((rcpts as Receipt[]) ?? []);
    setPayments((pmts as ErpPayment[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const balances = useMemo(() => {
    const m = new Map<string, number>();
    accounts.forEach((a) => m.set(a.id, a.opening_balance ?? 0));
    receipts.forEach((r) => { if (r.account_id) m.set(r.account_id, (m.get(r.account_id) ?? 0) + (r.amount ?? 0)); });
    payments.forEach((p) => { if (p.account_id) m.set(p.account_id, (m.get(p.account_id) ?? 0) - (p.amount ?? 0)); });
    return m;
  }, [accounts, receipts, payments]);

  const visible = accounts.filter((a) => showArchived || !a.is_archived);

  const save = async () => {
    if (!form.name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    setSaving(true);
    const ob = Number(form.opening_balance) || 0;
    const bankFields = {
      bank_name: form.bank_name.trim() || null,
      branch: form.branch.trim() || null,
      account_number: form.account_number.trim() || null,
      swift_code: form.swift_code.trim() || null,
    };
    const { error } = editingId
      ? await supabase.from("accounts").update({
          name: form.name.trim(), currency: form.currency, ...bankFields,
        } as any).eq("id", editingId)
      : await supabase.from("accounts").insert({
          name: form.name.trim(), currency: form.currency, opening_balance: ob, current_balance: ob, ...bankFields,
        } as any);
    setSaving(false);
    if (error) { toast({ title: "Couldn't save account", description: error.message, variant: "destructive" }); return; }
    toast({ title: editingId ? "Account updated" : "Account added" });
    setForm(emptyForm);
    setEditingId(null);
    setOpen(false);
    load();
  };

  const openEdit = (a: Account) => {
    setEditingId(a.id);
    setForm({
      name: a.name, currency: a.currency, opening_balance: String(a.opening_balance ?? 0),
      bank_name: a.bank_name ?? "", branch: a.branch ?? "", account_number: a.account_number ?? "", swift_code: a.swift_code ?? "",
    });
    setOpen(true);
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const toggleArchive = async (a: Account) => {
    const { error } = await supabase.from("accounts").update({ is_archived: a.is_archived ? 0 : 1 } as any).eq("id", a.id);
    if (error) { toast({ title: "Couldn't update account", variant: "destructive" }); return; }
    load();
  };

  const txnsFor = (accountId: string) => {
    const rows: { date: string; type: "Receipt" | "Payment"; ref: string; amount: number }[] = [];
    receipts.filter((r) => r.account_id === accountId).forEach((r) => rows.push({ date: r.date, type: "Receipt", ref: r.reference, amount: r.amount }));
    payments.filter((p) => p.account_id === accountId).forEach((p) => rows.push({ date: p.date, type: "Payment", ref: p.reference, amount: -p.amount }));
    return rows.sort((a, b) => (a.date < b.date ? 1 : -1));
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Bank &amp; Cash Accounts</h1>
            <p className="mt-1 text-sm text-muted-foreground">{loading ? "Loading…" : `${visible.length} account${visible.length !== 1 ? "s" : ""}`}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? "Hide archived" : "Show archived"}
            </Button>
            <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditingId(null); setForm(emptyForm); } }}>
              <DialogTrigger asChild><Button size="sm" className="gap-2 rounded-lg" onClick={openAdd}><Plus className="h-4 w-4" /> Add Account</Button></DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>{editingId ? "Edit Account" : "Add Account"}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Equity Bank KES" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Currency</Label>
                      <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                        {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label>Opening Balance</Label>
                      <Input type="number" value={form.opening_balance} disabled={!!editingId}
                        onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} />
                    </div>
                  </div>
                  <div className="border-t border-border pt-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bank Details (leave blank for cash accounts)</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>Bank Name</Label><Input value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} placeholder="e.g. Equity Bank" /></div>
                      <div><Label>Branch</Label><Input value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} placeholder="e.g. Westlands" /></div>
                      <div><Label>Account Number</Label><Input value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} /></div>
                      <div><Label>SWIFT Code</Label><Input value={form.swift_code} onChange={(e) => setForm({ ...form, swift_code: e.target.value })} /></div>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </header>

        <div className="space-y-3">
          {visible.map((a) => (
            <Card key={a.id} className="rounded-xl border border-border p-3 shadow-card sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-2 sm:gap-3">
                  <Landmark className="h-4 w-4 shrink-0 text-primary sm:h-5 sm:w-5" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium sm:text-base">{a.name} {a.is_archived ? <span className="text-xs text-muted-foreground">(archived)</span> : null}</p>
                    <p className="truncate text-[11px] text-muted-foreground sm:text-xs">{a.currency}{a.bank_name ? ` · ${a.bank_name}` : ""}{a.account_number ? ` · ${a.account_number}` : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 sm:gap-4">
                  <p className="text-sm font-bold tabular-nums sm:text-lg">{fmtMoney(balances.get(a.id) ?? 0, a.currency)}</p>
                  <Button variant="ghost" size="sm" className="h-8 px-2 text-xs sm:h-9 sm:px-3 sm:text-sm" onClick={() => setExpanded(expanded === a.id ? null : a.id)}>
                    {expanded === a.id ? "Hide" : "Details"}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 sm:hidden" onClick={() => openEdit(a)} aria-label="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="hidden sm:inline-flex sm:h-9 sm:px-3 sm:text-sm" onClick={() => openEdit(a)}>Edit</Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9" onClick={() => toggleArchive(a)}>
                    {a.is_archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              {expanded === a.id && (
                <div className="mt-4 space-y-4">
                  {(a.bank_name || a.branch || a.account_number || a.swift_code) && (
                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs sm:grid-cols-4">
                      <div><p className="text-muted-foreground">Bank</p><p className="font-medium">{a.bank_name ?? "—"}</p></div>
                      <div><p className="text-muted-foreground">Branch</p><p className="font-medium">{a.branch ?? "—"}</p></div>
                      <div><p className="text-muted-foreground">Account No.</p><p className="font-medium">{a.account_number ?? "—"}</p></div>
                      <div><p className="text-muted-foreground">SWIFT Code</p><p className="font-medium">{a.swift_code ?? "—"}</p></div>
                    </div>
                  )}
                  <div className="overflow-x-auto rounded-lg border border-border">
                  <Table className="min-w-[480px]">
                    <TableHeader>
                      <TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Reference</TableHead><TableHead className="text-right">Amount</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {txnsFor(a.id).length === 0 ? (
                        <TableRow><TableCell colSpan={4} className="h-16 text-center text-muted-foreground">No transactions yet</TableCell></TableRow>
                      ) : txnsFor(a.id).map((t, i) => (
                        <TableRow key={i}>
                          <TableCell>{fmtDate(t.date)}</TableCell>
                          <TableCell>{t.type}</TableCell>
                          <TableCell>{t.ref}</TableCell>
                          <TableCell className={`text-right tabular-nums ${t.amount < 0 ? "text-red-600" : "text-emerald-600"}`}>{fmtMoney(t.amount, a.currency)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>
                </div>
              )}
            </Card>
          ))}
          {!loading && visible.length === 0 && (
            <Card className="rounded-xl border border-border p-10 text-center text-muted-foreground shadow-card">No accounts yet.</Card>
          )}
        </div>
      </div>
    </AppShell>
  );
};

export default Accounts;
