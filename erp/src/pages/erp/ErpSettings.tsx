import { useEffect, useState } from "react";
import { Building2, Landmark, Plus, Save, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { supabase } from "@/lib/supabase";
import { Company, ExchangeRate, CURRENCIES, fmtDate, todayStr } from "@/lib/erp";
import { useAuth } from "@/contexts/AuthContext";
import { LogoUpload } from "@/components/onboarding/LogoUpload";

const ErpSettings = () => {
  const { business, refreshProfile } = useAuth();
  const [company, setCompany] = useState<Company | null>(null);
  const [saving, setSaving] = useState(false);
  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [newRate, setNewRate] = useState({ from: "USD", to: "KES", rate: "", date: todayStr() });
  const [addingRate, setAddingRate] = useState(false);

  const load = async () => {
    const { data: c } = await supabase.from("companies").select("*").limit(1).maybeSingle();
    if (c) {
      setCompany(c as Company);
    } else if (business?.id) {
      // No company profile row yet for this business (e.g. it predates the
      // multi-tenant migration, or onboarding's upsert didn't go through) —
      // create one now instead of leaving the page stuck on "Loading…".
      const { data: created } = await supabase
        .from("companies")
        .upsert({ id: business.id, name: business.business_name ?? "Your Business", currency: business.currency ?? "KES" } as any)
        .select("*")
        .maybeSingle();
      setCompany((created as Company) ?? null);
    }
    const { data: r } = await supabase.from("exchange_rates").select("*").order("date", { ascending: false });
    setRates((r as ExchangeRate[]) ?? []);
  };

  useEffect(() => { load(); }, [business?.id]);

  const field = (key: keyof Company, value: string) => setCompany((c) => (c ? { ...c, [key]: value } as Company : c));

  const handleLogoUploaded = async (url: string) => {
    field("logo_url", url);
    if (business?.id) {
      await supabase.from("businesses").update({ logo_url: url }).eq("id", business.id);
      await refreshProfile();
    }
  };

  const saveCompany = async () => {
    if (!company) return;
    setSaving(true);
    const { error } = await supabase.from("companies").update({
      name: company.name, currency: company.currency, address: company.address, logo_url: company.logo_url,
      pin_no: company.pin_no, phone: company.phone, email: company.email, website: company.website,
      locations: company.locations, bank_name: company.bank_name, branch: company.branch,
      kes_account: company.kes_account, usd_account: company.usd_account, swift_code: company.swift_code,
    } as any).eq("id", company.id);
    setSaving(false);
    if (error) { toast({ title: "Couldn't save company profile", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Company profile saved" });
  };

  const addRate = async () => {
    if (!newRate.rate) { toast({ title: "Enter a rate", variant: "destructive" }); return; }
    setAddingRate(true);
    const { error } = await supabase.from("exchange_rates").insert({
      date: newRate.date, from_currency: newRate.from, to_currency: newRate.to, rate: Number(newRate.rate),
    } as any);
    setAddingRate(false);
    if (error) { toast({ title: "Couldn't add rate", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Exchange rate added" });
    setNewRate({ ...newRate, rate: "" });
    load();
  };

  if (!company) return <AppShell><p className="text-muted-foreground">Loading…</p></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Company &amp; Exchange Rates</h1>
          <p className="mt-1 text-sm text-muted-foreground">Branding, contact and fallback bank details used on quotes/invoices, plus FX rates used across reports.</p>
        </header>

        <Card className="rounded-xl border border-border p-5 shadow-card">
          <div className="mb-4 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Company Profile</h2>
          </div>

          <LogoUpload logoUrl={company.logo_url} onUploaded={handleLogoUploaded} />

          <div className="flex flex-col gap-6 sm:flex-row">
            <div className="flex-1 space-y-5">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div><Label>Company Name</Label><Input value={company.name} onChange={(e) => field("name", e.target.value)} /></div>
                  <div>
                    <Label>Base Currency</Label>
                    <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={company.currency} onChange={(e) => field("currency", e.target.value)}>
                      {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div><Label>PIN No (VAT No)</Label><Input value={company.pin_no ?? ""} onChange={(e) => field("pin_no", e.target.value)} /></div>
                  <div className="sm:col-span-1"><Label>Office Locations</Label><Input value={company.locations ?? ""} onChange={(e) => field("locations", e.target.value)} placeholder="Nairobi, Mombasa" /></div>
                  <div className="sm:col-span-2"><Label>Address</Label><Input value={company.address ?? ""} onChange={(e) => field("address", e.target.value)} /></div>
                </div>
              </div>

              <Separator />

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contact</p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div><Label>Phone</Label><Input value={company.phone ?? ""} onChange={(e) => field("phone", e.target.value)} /></div>
                  <div><Label>Email</Label><Input value={company.email ?? ""} onChange={(e) => field("email", e.target.value)} /></div>
                  <div><Label>Website</Label><Input value={company.website ?? ""} onChange={(e) => field("website", e.target.value)} /></div>
                </div>
              </div>
            </div>
          </div>

          <Separator className="my-5" />

          <div>
            <div className="mb-2 flex items-center gap-2">
              <Landmark className="h-3.5 w-3.5 text-muted-foreground" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Fallback Bank Details
              </p>
            </div>
            <p className="mb-3 text-xs text-muted-foreground">
              Shown on a quote/invoice only when that document doesn't have its own "Pay Into" account selected
              (see Bank &amp; Cash Accounts for per-account details).
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              <div><Label>Bank Name</Label><Input value={company.bank_name ?? ""} onChange={(e) => field("bank_name", e.target.value)} /></div>
              <div><Label>Branch</Label><Input value={company.branch ?? ""} onChange={(e) => field("branch", e.target.value)} /></div>
              <div><Label>SWIFT Code</Label><Input value={company.swift_code ?? ""} onChange={(e) => field("swift_code", e.target.value)} /></div>
              <div><Label>KES Account</Label><Input value={company.kes_account ?? ""} onChange={(e) => field("kes_account", e.target.value)} /></div>
              <div><Label>USD Account</Label><Input value={company.usd_account ?? ""} onChange={(e) => field("usd_account", e.target.value)} /></div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <Button onClick={saveCompany} disabled={saving} className="gap-2"><Save className="h-4 w-4" /> {saving ? "Saving…" : "Save Profile"}</Button>
          </div>
        </Card>

        <Card className="rounded-xl border border-border p-5 shadow-card">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Exchange Rates (to KES)</h2>
          </div>

          <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-muted/20 p-3">
            <div>
              <Label className="text-xs">From</Label>
              <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={newRate.from} onChange={(e) => setNewRate({ ...newRate, from: e.target.value })}>
                {CURRENCIES.filter((c) => c !== "KES").map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <Label className="text-xs">To</Label>
              <Input className="h-9 w-20" value="KES" disabled />
            </div>
            <div><Label className="text-xs">Rate</Label><Input type="number" className="h-9 w-28" value={newRate.rate} onChange={(e) => setNewRate({ ...newRate, rate: e.target.value })} /></div>
            <div><Label className="text-xs">Effective Date</Label><Input type="date" className="h-9" value={newRate.date} onChange={(e) => setNewRate({ ...newRate, date: e.target.value })} /></div>
            <Button size="sm" className="gap-1" onClick={addRate} disabled={addingRate}><Plus className="h-3.5 w-3.5" /> {addingRate ? "Adding…" : "Add Rate"}</Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <Table className="min-w-[400px]">
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Effective Date</TableHead><TableHead>Pair</TableHead><TableHead className="text-right">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rates.length === 0 ? <TableRow><TableCell colSpan={3} className="h-16 text-center text-muted-foreground">No rates yet.</TableCell></TableRow> :
                  rates.map((r) => (
                    <TableRow key={r.id} className="hover:bg-muted/30">
                      <TableCell>{fmtDate(r.date)}</TableCell>
                      <TableCell className="font-medium">{r.from_currency} → {r.to_currency}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.rate}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
};

export default ErpSettings;
