// Public, unauthenticated view for a sales invoice or quote — the target of
// the QR code printed on invoicePdf.ts. Reuses the Worker's /functions/
// get-public-sales-invoice|quote endpoint (no auth required, mirrors the
// existing get-public-invoice pattern in PublicPayInvoice.tsx) and renders
// the exact same print template via an iframe so what a third party sees by
// scanning the QR matches the printed document.
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2, AlertCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { renderInvoicePdfHtml } from "@/lib/invoicePdf";

const PublicViewDocument = ({ kind }: { kind: "invoice" | "quote" }) => {
  const { id } = useParams();
  const [html, setHtml] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const fn = kind === "invoice" ? "get-public-sales-invoice" : "get-public-sales-quote";
      const { data, error } = await supabase.functions.invoke(fn, { body: { id } });
      if (error || !data?.doc) { setNotFound(true); return; }
      const rendered = await renderInvoicePdfHtml({
        kind,
        company: data.company,
        customer: data.customer,
        doc: data.doc,
        lineItems: data.lineItems ?? [],
        receipts: data.receipts ?? [],
        bankAccount: data.account ?? null,
      });
      setHtml(rendered);
    })();
  }, [id, kind]);

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-muted-foreground">
        <AlertCircle className="h-10 w-10" />
        <p>{kind === "invoice" ? "Invoice" : "Quote"} not found.</p>
      </div>
    );
  }

  if (!html) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <iframe title={`${kind} view`} srcDoc={html} className="h-screen w-full border-0" />
  );
};

export default PublicViewDocument;
