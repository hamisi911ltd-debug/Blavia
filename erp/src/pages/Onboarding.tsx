import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/ui/use-toast";
import { BUSINESS_CATEGORIES } from "@/lib/taxRules";
import { getBusinessType } from "@/lib/businessTypes";
import { BusinessTypePicker } from "@/components/onboarding/BusinessTypePicker";
import { LogoUpload } from "@/components/onboarding/LogoUpload";
const logo = "/branding/speedmove-logo.png";

const BRAND = "#0d1f2d";
const STEPS = ["Business type", "Business details", "Confirm"] as const;

// Three steps: pick an industry from the catalogue (drives which modules and
// dashboard you get), fill in profile + logo, then confirm. Writes land on
// `businesses` only at the end (handleFinish) — earlier steps just hold
// local state so a user can go back and forth without partial saves.
const Onboarding = () => {
  const { business, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [businessType, setBusinessType] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState("");
  const [annualTurnover, setAnnualTurnover] = useState("");
  const [vatRegistered, setVatRegistered] = useState(false);
  const [currency, setCurrency] = useState("KES");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [kraPin, setKraPin] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!business) return;
    if (business.onboarding_completed) {
      navigate("/home", { replace: true });
      return;
    }
    setBusinessName(business.business_name ?? "");
    setCurrency(business.currency ?? "KES");
    setBusinessType(business.business_type ?? null);
    setLogoUrl(business.logo_url ?? null);
  }, [business, navigate]);

  const selectedType = businessType ? getBusinessType(businessType) : null;

  const canContinueStep0 = !!businessType;
  const canContinueStep1 = businessName.trim().length > 0 && !!category;

  const handleFinish = async () => {
    if (!business?.id || !businessType) return;
    setSaving(true);
    const { error } = await supabase
      .from("businesses")
      .update({
        business_name: businessName.trim(),
        business_type: businessType,
        business_category: category,
        annual_turnover: annualTurnover ? Number(annualTurnover) : 0,
        vat_registered: vatRegistered,
        currency,
        business_phone: phone || null,
        business_email: email || null,
        street_address: address || null,
        kra_pin: kraPin || null,
        logo_url: logoUrl,
        onboarding_completed: true,
      })
      .eq("id", business.id);

    if (error) {
      setSaving(false);
      toast({ title: "Couldn't save your business profile", description: error.message, variant: "destructive" });
      return;
    }

    // Every business needs its own company profile row (branding/bank
    // details shown on quotes & invoices) — upsert one keyed by business_id
    // rather than relying on the old single seeded row.
    await supabase.from("companies").upsert({
      id: business.id,
      name: businessName.trim(),
      currency,
      address: address || null,
      logo_url: logoUrl,
      pin_no: kraPin || null,
      phone: phone || null,
      email: email || null,
    } as any);

    setSaving(false);
    await refreshProfile();
    toast({ title: `Welcome to Blavia, ${profile?.full_name?.split(" ")[0] ?? "there"}!` });
    navigate("/home", { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl p-2" style={{ background: BRAND }}>
            <img src={logo} alt="Blavia" className="h-full w-full rounded bg-white/90 object-contain p-1" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: BRAND }}>
            Set up your business
          </h1>
          <p className="max-w-md text-sm text-muted-foreground">
            Tell us what kind of business you run — we'll configure the app around it.
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2">
          {STEPS.map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <div className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                i <= step ? "text-white" : "bg-muted text-muted-foreground"
              }`} style={i <= step ? { background: BRAND } : undefined}>
                {i + 1}
              </div>
              <span className={`text-xs ${i === step ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{label}</span>
              {i < STEPS.length - 1 && <div className="h-px w-6 bg-border" />}
            </div>
          ))}
        </div>

        <div className="space-y-4 rounded-xl border bg-card p-6 shadow-sm" style={{ borderColor: `${BRAND}20` }}>
          {step === 0 && (
            <>
              <div>
                <h2 className="text-base font-semibold text-foreground">What kind of business is this?</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">This decides which tools and dashboard you'll see — you can't be sure yet, but you can change it later in Settings.</p>
              </div>
              <BusinessTypePicker value={businessType} onChange={setBusinessType} />
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <h2 className="text-base font-semibold text-foreground">Business details</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {selectedType ? `Set up for ${selectedType.label}.` : ""}
                </p>
              </div>

              <LogoUpload logoUrl={logoUrl} onUploaded={setLogoUrl} />

              <div className="space-y-2">
                <Label htmlFor="ob-name">Business name</Label>
                <Input id="ob-name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Kamau Enterprises Ltd" />
              </div>

              <div className="space-y-2">
                <Label>Tax category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger>
                  <SelectContent>
                    {BUSINESS_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">Used to calculate the right taxes — separate from the business type above.</p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="ob-phone">Phone</Label>
                  <Input id="ob-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+254 7xx xxx xxx" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ob-email">Email</Label>
                  <Input id="ob-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="hello@business.com" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ob-address">Address</Label>
                <Input id="ob-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city" />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="ob-turnover">Annual turnover (KES)</Label>
                  <Input id="ob-turnover" type="number" inputMode="decimal" min={0} value={annualTurnover} onChange={(e) => setAnnualTurnover(e.target.value)} placeholder="0" />
                </div>
                <div className="space-y-2">
                  <Label>Currency</Label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="KES">KES</SelectItem>
                      <SelectItem value="USD">USD</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ob-pin">KRA PIN (optional)</Label>
                <Input id="ob-pin" value={kraPin} onChange={(e) => setKraPin(e.target.value)} placeholder="P000000000X" />
              </div>

              <label className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-background/40 px-3 py-2.5">
                <Checkbox checked={vatRegistered} onCheckedChange={(v) => setVatRegistered(!!v)} />
                <span className="text-sm text-foreground">I'm registered for VAT with KRA</span>
              </label>
            </>
          )}

          {step === 2 && selectedType && (
            <>
              <div>
                <h2 className="text-base font-semibold text-foreground">Confirm</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Here's what we'll set up.</p>
              </div>
              <div className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-4 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Business type</span><span className="font-medium">{selectedType.label}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Business name</span><span className="font-medium">{businessName || "—"}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Currency</span><span className="font-medium">{currency}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tax category</span><span className="font-medium">{category || "—"}</span></div>
              </div>
              <p className="text-xs text-muted-foreground">
                You can change any of this later in Settings.
              </p>
            </>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            {step > 0 ? (
              <Button variant="outline" onClick={() => setStep((s) => s - 1)} className="gap-2">
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
            ) : <span />}

            {step < 2 ? (
              <Button
                onClick={() => {
                  if (step === 0 && !canContinueStep0) { toast({ title: "Pick a business type to continue", variant: "destructive" }); return; }
                  if (step === 1 && !canContinueStep1) { toast({ title: "Business name and tax category are required", variant: "destructive" }); return; }
                  setStep((s) => s + 1);
                }}
                className="gap-2 text-white hover:opacity-90"
                style={{ background: BRAND }}
              >
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={handleFinish} disabled={saving} className="gap-2 text-white hover:opacity-90" style={{ background: BRAND }}>
                {saving ? "Saving…" : "Finish setup"}
                {!saving && <ArrowRight className="h-4 w-4" />}
              </Button>
            )}
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Building2 className="h-3.5 w-3.5" />
          You can change any of this later in Settings.
        </p>
      </div>
    </div>
  );
};

export default Onboarding;
