import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/lib/supabase";
import { Customer, SalesQuote, SalesInvoice, Receipt, ErpDocument, fmtDate, fmtMoney } from "@/lib/erp";
import { DocumentsList } from "@/components/erp/DocumentsList";
import { UploadDocumentDialog } from "@/components/erp/UploadDocumentDialog";

const CustomerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [quotes, setQuotes] = useState<SalesQuote[]>([]);
  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [documents, setDocuments] = useState<ErpDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);

  const loadDocuments = async () => {
    if (!id) return;
    const { data } = await supabase.from("documents").select("*").eq("customer_id", id).order("created_at", { ascending: false });
    setDocuments((data as ErpDocument[]) ?? []);
  };

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      const [{ data: cust }, { data: qs }, { data: invs }, { data: rcpts }, { data: docs }] = await Promise.all([
        supabase.from("customers").select("*").eq("id", id).single(),
        supabase.from("sales_quotes").select("*").eq("customer_id", id).order("issue_date", { ascending: false }),
        supabase.from("sales_invoices").select("*").eq("customer_id", id).order("issue_date", { ascending: false }),
        supabase.from("receipts").select("*").eq("customer_id", id).order("date", { ascending: false }),
        supabase.from("documents").select("*").eq("customer_id", id).order("created_at", { ascending: false }),
      ]);
      setCustomer(cust as Customer);
      setQuotes((qs as SalesQuote[]) ?? []);
      setInvoices((invs as SalesInvoice[]) ?? []);
      setReceipts((rcpts as Receipt[]) ?? []);
      setDocuments((docs as ErpDocument[]) ?? []);
      setLoading(false);
    })();
  }, [id]);

  if (loading || !customer) return <AppShell><p className="text-muted-foreground">Loading…</p></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/customers")}><ArrowLeft className="h-4 w-4" /></Button>
          <h1 className="text-2xl font-bold tracking-tight">{customer.name}</h1>
        </header>

        <Card className="grid grid-cols-1 gap-3 rounded-xl border border-border p-5 text-sm shadow-card sm:grid-cols-2">
          <div><span className="text-muted-foreground">Code:</span> {customer.code ?? "—"}</div>
          <div><span className="text-muted-foreground">Currency:</span> {customer.currency}</div>
          <div><span className="text-muted-foreground">Email:</span> {customer.email ?? "—"}</div>
          <div><span className="text-muted-foreground">Phone:</span> {customer.phone ?? "—"}</div>
          <div className="sm:col-span-2"><span className="text-muted-foreground">Billing Address:</span> {customer.billing_address ?? "—"}</div>
        </Card>

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <h2 className="p-4 pb-0 text-sm font-semibold">Quotes</h2>
          <Table className="min-w-[480px]">
            <TableHeader><TableRow><TableHead>Reference</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {quotes.length === 0 ? <TableRow><TableCell colSpan={3} className="h-16 text-center text-muted-foreground">None</TableCell></TableRow> :
                quotes.map((q) => (
                  <TableRow key={q.id} className="cursor-pointer hover:bg-muted/30" onClick={() => navigate(`/quotes/${q.id}/edit`)}>
                    <TableCell>{q.reference}</TableCell><TableCell>{fmtDate(q.issue_date)}</TableCell><TableCell className="capitalize">{q.status}</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </Card>

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <h2 className="p-4 pb-0 text-sm font-semibold">Invoices</h2>
          <Table className="min-w-[480px]">
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {invoices.length === 0 ? <TableRow><TableCell colSpan={3} className="h-16 text-center text-muted-foreground">None</TableCell></TableRow> :
                invoices.map((inv) => (
                  <TableRow key={inv.id} className="cursor-pointer hover:bg-muted/30" onClick={() => navigate(`/invoices/erp/${inv.id}`)}>
                    <TableCell>{inv.number}</TableCell><TableCell>{fmtDate(inv.issue_date)}</TableCell><TableCell className="capitalize">{inv.status.replace("_", " ")}</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </Card>

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <h2 className="p-4 pb-0 text-sm font-semibold">Receipts</h2>
          <Table className="min-w-[480px]">
            <TableHeader><TableRow><TableHead>Reference</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
            <TableBody>
              {receipts.length === 0 ? <TableRow><TableCell colSpan={3} className="h-16 text-center text-muted-foreground">None</TableCell></TableRow> :
                receipts.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.reference}</TableCell><TableCell>{fmtDate(r.date)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtMoney(r.amount, r.currency)}</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </Card>

        <Card className="overflow-hidden rounded-xl border border-border shadow-card">
          <div className="flex items-center justify-between p-4 pb-3">
            <h2 className="text-sm font-semibold">Attachments &amp; Files</h2>
            <Button size="sm" onClick={() => setUploadOpen(true)}><Plus className="mr-1.5 h-3.5 w-3.5" />Upload</Button>
          </div>
          <div className="overflow-x-auto">
            <DocumentsList documents={documents} onChanged={loadDocuments} emptyLabel="No files attached to this client yet." />
          </div>
        </Card>
      </div>

      <UploadDocumentDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploaded={loadDocuments}
        lockedCustomerId={id}
      />
    </AppShell>
  );
};

export default CustomerDetail;
