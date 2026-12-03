import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, FileText, Plus, Printer, Search, ArrowRightLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { supabase } from "@/lib/supabase";
import { SalesQuote, Customer, fmtDate, rpc, STATUS_BADGE } from "@/lib/erp";
import { openInvoicePdf } from "@/lib/invoicePdf";
import { getCompany } from "@/lib/erp";
import { useAuth } from "@/contexts/AuthContext";

const SalesQuotes = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [quotes, setQuotes] = useState<(SalesQuote & { customer?: Customer })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    const { data: qs } = await supabase.from("sales_quotes").select("*").order("created_at", { ascending: false });
    const { data: customers } = await supabase.from("customers").select("*");
    const custMap = new Map((customers as Customer[] ?? []).map((c) => [c.id, c]));
    setQuotes((qs as SalesQuote[] ?? []).map((q) => ({ ...q, customer: custMap.get(q.customer_id) })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return quotes;
    return quotes.filter((row) => [row.reference, row.customer?.name, row.status].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)));
  }, [quotes, search]);

  const clone = async (quote: SalesQuote) => {
    const ref = await rpc<string>("generate_quote_reference");
    const { data: lineItems } = await supabase.from("sales_quote_line_items").select("*").eq("quote_id", quote.id);
    const { data: newQuote, error } = await supabase.from("sales_quotes").insert({
      ...quote, id: undefined, reference: ref, status: "active", created_at: undefined, updated_at: undefined,
    } as any).select().single();
    if (error || !newQuote) { toast({ title: "Couldn't clone quote", variant: "destructive" }); return; }
    for (const li of (lineItems ?? [])) {
      await supabase.from("sales_quote_line_items").insert({
        quote_id: newQuote.id, description: li.description, quantity: li.quantity, unit_price: li.unit_price,
        tax_rate_pct: li.tax_rate_pct, amount: li.amount, sort_order: li.sort_order,
      } as any);
    }
    toast({ title: `Cloned as ${ref}` });
    navigate(`/quotes/${newQuote.id}/edit`);
  };

  const convertToInvoice = async (quote: SalesQuote) => {
    try {
      const invoice = await rpc<any>("convert_quote_to_invoice", { quote_id: quote.id });
      toast({ title: `Converted to invoice ${invoice.number}` });
      navigate(`/invoices/erp/${invoice.id}`);
    } catch (e: any) {
      toast({ title: "Couldn't convert to invoice", description: e.message, variant: "destructive" });
    }
  };

  const printPdf = async (quote: SalesQuote) => {
    const [company, { data: lineItems }, { data: customer }, bankAccount] = await Promise.all([
      getCompany(),
      supabase.from("sales_quote_line_items").select("*").eq("quote_id", quote.id).order("sort_order"),
      supabase.from("customers").select("*").eq("id", quote.customer_id).single(),
      quote.bank_account_id
        ? supabase.from("accounts").select("*").eq("id", quote.bank_account_id).single().then(({ data }) => data as any)
        : Promise.resolve(null),
    ]);
    await openInvoicePdf({ kind: "quote", company, customer: customer as Customer, doc: quote, lineItems: lineItems ?? [], bankAccount, preparedByName: profile?.full_name ?? user?.email ?? "" });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Sales Quotes</h1>
            <p className="mt-1 text-sm text-muted-foreground">{loading ? "Loading…" : `${quotes.length} quote${quotes.length !== 1 ? "s" : ""}`}</p>
          </div>
          <Button size="sm" className="gap-2 rounded-lg" onClick={() => navigate("/quotes/new")}>
            <Plus className="h-4 w-4" /> New Quote
          </Button>
        </header>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search quotes…" className="h-9 rounded-lg pl-10 text-sm" />
        </div>

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Reference</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                  <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" /> No quotes yet.
                </TableCell></TableRow>
              ) : filtered.map((q) => (
                <TableRow key={q.id} className="hover:bg-muted/30">
                  <TableCell className="cursor-pointer font-medium" onClick={() => navigate(`/quotes/${q.id}/edit`)}>{q.reference}</TableCell>
                  <TableCell>{q.customer?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDate(q.issue_date)}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDate(q.expiry_date)}</TableCell>
                  <TableCell>
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${STATUS_BADGE[q.status] ?? ""}`}>{q.status}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" title="Clone" onClick={() => clone(q)}><Copy className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" title="Print / PDF" onClick={() => printPdf(q)}><Printer className="h-4 w-4" /></Button>
                      {q.status !== "accepted" && (
                        <Button variant="ghost" size="icon" title="Convert to Invoice" onClick={() => convertToInvoice(q)}><ArrowRightLeft className="h-4 w-4" /></Button>
                      )}
                    </div>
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

export default SalesQuotes;
