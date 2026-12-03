import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronUp, Save } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import { supabase } from "@/lib/supabase";
import { CURRENCIES, Customer, Account, rpc, todayStr } from "@/lib/erp";
import { LineItemsTable, EditableLineItem, emptyLineItem, lineSubtotal, lineTaxAmount } from "@/components/erp/LineItemsTable";

const FREIGHT_KEYS = [
  ["shipment_file_ref", "File Ref"], ["port_of_loading", "Port of Loading"], ["port_of_discharge", "Port of Discharge"],
  ["vessel", "Vessel"], ["eta", "ETA"], ["hbl_no", "HBL No"], ["shipper", "Shipper"], ["consignee", "Consignee"],
  ["notify_party", "Notify Party"], ["packages", "Packages"], ["weight_kg", "Weight (KG)"],
  ["container_no_size", "Cont No/Size"], ["volume_cbm", "Volume (CBM)"], ["commodity_details", "Commodity Details"],
] as const;

const SalesQuoteForm = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [showFreight, setShowFreight] = useState(false);

  const [customerId, setCustomerId] = useState("");
  const [issueDate, setIssueDate] = useState(todayStr());
  const [expiryDate, setExpiryDate] = useState("");
  const [currency, setCurrency] = useState("KES");
  const [notes, setNotes] = useState("");
  const [bankAccountId, setBankAccountId] = useState("");
  const [freight, setFreight] = useState<Record<string, string>>({});
  const [items, setItems] = useState<EditableLineItem[]>([emptyLineItem()]);

  useEffect(() => {
    supabase.from("customers").select("*").order("name").then(({ data }) => setCustomers((data as Customer[]) ?? []));
    supabase.from("accounts").select("*").eq("is_archived", 0).order("name").then(({ data }) => setAccounts((data as Account[]) ?? []));
  }, []);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      const { data: quote } = await supabase.from("sales_quotes").select("*").eq("id", id).single();
      const { data: lineItems } = await supabase.from("sales_quote_line_items").select("*").eq("quote_id", id).order("sort_order");
      if (quote) {
        setCustomerId(quote.customer_id);
        setIssueDate(quote.issue_date);
        setExpiryDate(quote.expiry_date ?? "");
        setCurrency(quote.currency);
        setNotes(quote.notes ?? "");
        setBankAccountId(quote.bank_account_id ?? "");
        const f: Record<string, string> = {};
        FREIGHT_KEYS.forEach(([k]) => { if ((quote as any)[k]) { f[k] = String((quote as any)[k]); setShowFreight(true); } });
        setFreight(f);
      }
      if (lineItems?.length) setItems(lineItems.map((li: any) => ({
        id: li.id, description: li.description,
        quantity: String(li.quantity ?? 1), unit_price: String(li.unit_price ?? li.amount ?? 0), tax_rate_pct: String(li.tax_rate_pct ?? 0),
      })));
      setLoading(false);
    })();
  }, [id]);

  const save = async () => {
    if (!customerId) { toast({ title: "Select a customer", variant: "destructive" }); return; }
    if (items.every((it) => !it.description.trim())) { toast({ title: "Add at least one line item", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const freightPayload: Record<string, any> = {};
      FREIGHT_KEYS.forEach(([k]) => { freightPayload[k] = freight[k]?.trim() ? freight[k].trim() : null; });

      let quoteId = id;
      if (isEdit) {
        await supabase.from("sales_quotes").update({
          customer_id: customerId, issue_date: issueDate, expiry_date: expiryDate || null,
          currency, notes: notes || null, bank_account_id: bankAccountId || null, ...freightPayload,
        } as any).eq("id", id);
        await supabase.from("sales_quote_line_items").delete().eq("quote_id", id);
      } else {
        const reference = await rpc<string>("generate_quote_reference");
        const { data, error } = await supabase.from("sales_quotes").insert({
          reference, customer_id: customerId, issue_date: issueDate, expiry_date: expiryDate || null,
          status: "active", currency, notes: notes || null, bank_account_id: bankAccountId || null, ...freightPayload,
        } as any).select().single();
        if (error || !data) throw new Error(error?.message ?? "Insert failed");
        quoteId = data.id;
      }

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it.description.trim()) continue;
        const qty = Number(it.quantity) || 1;
        const unitPrice = Number(it.unit_price) || 0;
        const taxPct = Number(it.tax_rate_pct) || 0;
        await supabase.from("sales_quote_line_items").insert({
          quote_id: quoteId, description: it.description.trim(), quantity: qty, unit_price: unitPrice,
          tax_rate_pct: taxPct, amount: lineSubtotal(it) + lineTaxAmount(it), sort_order: i,
        } as any);
      }
      toast({ title: isEdit ? "Quote updated" : "Quote created" });
      navigate("/quotes");
    } catch (e: any) {
      toast({ title: "Couldn't save quote", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <AppShell><p className="text-muted-foreground">Loading…</p></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/quotes")}><ArrowLeft className="h-4 w-4" /></Button>
          <h1 className="text-2xl font-bold tracking-tight">{isEdit ? "Edit Quote" : "New Quote"}</h1>
        </header>

        <Card className="space-y-4 rounded-xl border border-border p-5 shadow-card">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Customer *</Label>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Select customer…</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <Label>Currency</Label>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div><Label>Issue Date</Label><Input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></div>
            <div><Label>Expiry Date</Label><Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} /></div>
            <div className="sm:col-span-2">
              <Label>Pay Into (Bank/Cash Account)</Label>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={bankAccountId} onChange={(e) => setBankAccountId(e.target.value)}>
                <option value="">Use company default bank details</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">Shown on the printed quote as where the customer should remit payment.</p>
            </div>
          </div>
          <div><Label>Notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></div>
        </Card>

        <Card className="rounded-xl border border-border p-5 shadow-card">
          <button type="button" className="flex w-full items-center justify-between text-sm font-semibold" onClick={() => setShowFreight((v) => !v)}>
            Shipment Details (optional)
            {showFreight ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {showFreight && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {FREIGHT_KEYS.map(([key, label]) => (
                <div key={key}>
                  <Label className="text-xs">{label}</Label>
                  <Input value={freight[key] ?? ""} onChange={(e) => setFreight((p) => ({ ...p, [key]: e.target.value }))} className="h-9 text-sm" />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="rounded-xl border border-border p-5 shadow-card">
          <LineItemsTable items={items} currency={currency} onChange={setItems} />
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => navigate("/quotes")}>Cancel</Button>
          <Button onClick={save} disabled={saving} className="gap-2"><Save className="h-4 w-4" /> {saving ? "Saving…" : "Save Quote"}</Button>
        </div>
      </div>
    </AppShell>
  );
};

export default SalesQuoteForm;
