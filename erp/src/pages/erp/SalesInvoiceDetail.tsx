import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRightLeft, FileText, Printer, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { supabase } from "@/lib/supabase";
import {
  SalesInvoice, SalesInvoiceLineItem, SalesQuote, Customer, Receipt, Account, ErpDocument, fmtDate, fmtMoney, invoiceStatus,
  STATUS_BADGE, getCompany, rpc, FREIGHT_FIELDS, hasAnyFreightField,
} from "@/lib/erp";
import { DocumentsList } from "@/components/erp/DocumentsList";
import { UploadDocumentDialog } from "@/components/erp/UploadDocumentDialog";
import { openInvoicePdf } from "@/lib/invoicePdf";
import { useAuth } from "@/contexts/AuthContext";

const SalesInvoiceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [invoice, setInvoice] = useState<SalesInvoice | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [lineItems, setLineItems] = useState<SalesInvoiceLineItem[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [bankAccount, setBankAccount] = useState<Account | null>(null);
  const [sourceQuote, setSourceQuote] = useState<SalesQuote | null>(null);
  const [documents, setDocuments] = useState<ErpDocument[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);

  const loadDocuments = async (invoiceId: string) => {
    const { data } = await supabase.from("documents").select("*").eq("sales_invoice_id", invoiceId).order("created_at", { ascending: false });
    setDocuments((data as ErpDocument[]) ?? []);
  };

  const load = async () => {
    if (!id) return;
    setLoading(true);
    const { data: inv } = await supabase.from("sales_invoices").select("*").eq("id", id).single();
    if (inv) {
      const [{ data: cust }, { data: li }, { data: rcpts }] = await Promise.all([
        supabase.from("customers").select("*").eq("id", inv.customer_id).single(),
        supabase.from("sales_invoice_line_items").select("*").eq("invoice_id", id).order("sort_order"),
        supabase.from("receipts").select("*").eq("invoice_id", id).order("date"),
      ]);
      setInvoice(inv as SalesInvoice);
      setCustomer(cust as Customer);
      setLineItems((li as SalesInvoiceLineItem[]) ?? []);
      setReceipts((rcpts as Receipt[]) ?? []);
      if (inv.bank_account_id) {
        const { data: acc } = await supabase.from("accounts").select("*").eq("id", inv.bank_account_id).single();
        setBankAccount((acc as Account) ?? null);
      } else {
        setBankAccount(null);
      }
      if ((inv as any).quote_id) {
        const { data: q } = await supabase.from("sales_quotes").select("*").eq("id", (inv as any).quote_id).maybeSingle();
        setSourceQuote((q as SalesQuote) ?? null);
      } else {
        setSourceQuote(null);
      }
      await loadDocuments(inv.id);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  if (loading || !invoice) return <AppShell><p className="text-muted-foreground">Loading…</p></AppShell>;

  const total = lineItems.reduce((s, li) => s + li.quantity * li.unit_price * (1 + li.tax_rate_pct / 100), 0);
  const paid = receipts.reduce((s, r) => s + r.amount, 0);
  const balance = total - paid;
  const status = invoiceStatus(total, paid);

  const printPdf = async () => {
    const [company, bankAccount] = await Promise.all([
      getCompany(),
      invoice.bank_account_id
        ? supabase.from("accounts").select("*").eq("id", invoice.bank_account_id).single().then(({ data }) => data as any)
        : Promise.resolve(null),
    ]);
    await openInvoicePdf({
      kind: "invoice", company, customer, doc: invoice, lineItems, receipts, bankAccount,
      preparedByName: profile?.full_name ?? user?.email ?? "",
    });
  };

  const convertToQuote = async () => {
    setConverting(true);
    try {
      const quote = await rpc<any>("convert_invoice_to_quote", { invoice_id: invoice.id });
      toast({ title: `Duplicated as quote ${quote.reference}` });
      navigate(`/quotes/${quote.id}/edit`);
    } catch (e: any) {
      toast({ title: "Couldn't convert to quote", description: e.message, variant: "destructive" });
    } finally {
      setConverting(false);
    }
  };

  const freightPairs = FREIGHT_FIELDS
    .map(({ key, label }) => ({ label, value: (invoice as any)[key] }))
    .filter(({ value }) => value !== null && value !== undefined && String(value).trim() !== "");

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/invoices/erp")}><ArrowLeft className="h-4 w-4" /></Button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Invoice {invoice.number}</h1>
              <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${STATUS_BADGE[status]}`}>{status.replace("_", " ")}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {sourceQuote && (
              <Button variant="outline" size="sm" className="gap-2" onClick={() => navigate(`/quotes/${sourceQuote.id}/edit`)}>
                <FileText className="h-4 w-4" /> From Quote {sourceQuote.reference}
              </Button>
            )}
            <Button variant="outline" size="sm" className="gap-2" onClick={convertToQuote} disabled={converting}>
              <ArrowRightLeft className="h-4 w-4" /> {converting ? "Converting…" : "Duplicate as Quote"}
            </Button>
            <Button variant="outline" size="sm" className="gap-2" onClick={printPdf}><Printer className="h-4 w-4" /> Print / PDF</Button>
          </div>
        </header>

        <Card className="grid grid-cols-1 gap-4 rounded-xl border border-border p-5 shadow-card sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Customer</p>
            <p className="font-medium">{customer?.name ?? "—"}</p>
            <p className="text-xs text-muted-foreground">{customer?.billing_address}</p>
            {customer?.pin_no && <p className="text-xs text-muted-foreground">PIN: {customer.pin_no}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-muted-foreground">Issue Date: {fmtDate(invoice.issue_date)}</p>
            <p className="text-xs text-muted-foreground">Due Date: {fmtDate(invoice.due_date)}</p>
            <p className="text-xs text-muted-foreground">Currency: {invoice.currency}</p>
          </div>
          {invoice.notes && (
            <div className="sm:col-span-2 border-t border-border pt-3">
              <p className="text-xs font-medium text-muted-foreground">Notes</p>
              <p className="whitespace-pre-line text-sm">{invoice.notes}</p>
            </div>
          )}
        </Card>

        {hasAnyFreightField(invoice) && (
          <Card className="rounded-xl border border-border p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Shipment Details</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {freightPairs.map(({ label, value }) => (
                <div key={label}>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-sm font-medium">{String(value)}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card className="overflow-x-auto rounded-xl border border-border shadow-card">
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Tax Code</TableHead>
                <TableHead className="text-right">Tax Amount</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lineItems.map((li) => {
                const net = li.quantity * li.unit_price;
                const vat = net * (li.tax_rate_pct / 100);
                return (
                  <TableRow key={li.id}>
                    <TableCell>{li.description}</TableCell>
                    <TableCell className="text-right">{li.quantity}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtMoney(li.unit_price, invoice.currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtMoney(net, invoice.currency)}</TableCell>
                    <TableCell>{li.tax_rate_pct > 0 ? `${li.tax_rate_pct}% VAT` : "None"}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtMoney(vat, invoice.currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtMoney(net + vat, invoice.currency)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card className="rounded-xl border border-border p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Receipts Applied</h2>
            {receipts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No receipts recorded yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {receipts.map((r) => (
                  <li key={r.id} className="flex justify-between">
                    <span>{r.reference} · {fmtDate(r.date)}</span>
                    <span className="tabular-nums">{fmtMoney(r.amount, r.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="space-y-2 rounded-xl border border-border p-5 shadow-card">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Total</span><span className="tabular-nums">{fmtMoney(total, invoice.currency)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Paid</span><span className="tabular-nums text-emerald-600">{fmtMoney(paid, invoice.currency)}</span></div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold"><span>Balance</span><span className="tabular-nums text-red-600">{fmtMoney(balance, invoice.currency)}</span></div>
          </Card>
        </div>

        {bankAccount && (
          <Card className="rounded-xl border border-border p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Pay Into</h2>
            <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 md:grid-cols-4">
              <div><p className="text-xs text-muted-foreground">Account</p><p className="font-medium">{bankAccount.name} ({bankAccount.currency})</p></div>
              <div><p className="text-xs text-muted-foreground">Bank</p><p className="font-medium">{bankAccount.bank_name ?? "—"}</p></div>
              <div><p className="text-xs text-muted-foreground">Branch</p><p className="font-medium">{bankAccount.branch ?? "—"}</p></div>
              <div><p className="text-xs text-muted-foreground">Account No</p><p className="font-medium">{bankAccount.account_number ?? "—"}</p></div>
            </div>
          </Card>
        )}

        <Card className="rounded-xl border border-border shadow-card">
          <div className="flex items-center justify-between p-5 pb-3">
            <h2 className="text-sm font-semibold">Linked Documents</h2>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4" /> Attach Document
            </Button>
          </div>
          <DocumentsList
            documents={documents}
            onChanged={() => loadDocuments(invoice.id)}
            emptyLabel="No documents (BoL, delivery order, etc.) attached to this invoice yet."
          />
        </Card>
      </div>

      <UploadDocumentDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploaded={() => loadDocuments(invoice.id)}
        lockedCustomerId={invoice.customer_id}
        lockedSalesInvoiceId={invoice.id}
      />
    </AppShell>
  );
};

export default SalesInvoiceDetail;
