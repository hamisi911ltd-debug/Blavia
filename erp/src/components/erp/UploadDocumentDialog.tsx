import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";
import { supabase, documentsApi } from "@/lib/supabase";
import { Customer } from "@/lib/erp";
import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType } from "@/lib/businessTypes";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploaded: () => void;
  /** Pre-fills and locks the customer, for the Customer Detail "Attachments" tab. */
  lockedCustomerId?: string;
  /** Ties the upload to a specific quote/invoice, for their detail pages. */
  lockedSalesQuoteId?: string;
  lockedSalesInvoiceId?: string;
  defaultDocType?: string;
}

export function UploadDocumentDialog({ open, onOpenChange, onUploaded, lockedCustomerId, lockedSalesQuoteId, lockedSalesInvoiceId, defaultDocType }: Props) {
  const { business } = useAuth();
  const docTypes = getBusinessType(business?.business_type).docTypes;
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState(defaultDocType ?? docTypes[0]);
  const [customerId, setCustomerId] = useState<string>(lockedCustomerId ?? "");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lockedCustomerId || !open) return;
    supabase.from("customers").select("*").order("name").then(({ data }) => setCustomers((data as Customer[]) ?? []));
  }, [open, lockedCustomerId]);

  const reset = () => {
    setFile(null);
    setTitle("");
    setDocType(defaultDocType ?? docTypes[0]);
    setCustomerId(lockedCustomerId ?? "");
    setNotes("");
  };

  const handleSave = async () => {
    if (!file) {
      toast({ title: "Choose a file first", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { error } = await documentsApi.upload(file, {
        title: title || file.name,
        doc_type: docType,
        customer_id: (lockedCustomerId ?? customerId) || null,
        sales_quote_id: lockedSalesQuoteId ?? null,
        sales_invoice_id: lockedSalesInvoiceId ?? null,
        notes: notes || null,
      });
      if (error) throw new Error(error.message);
      toast({ title: "Document uploaded" });
      reset();
      onOpenChange(false);
      onUploaded();
    } catch (err) {
      toast({ title: "Upload failed", description: err instanceof Error ? err.message : undefined, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Upload Document</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="doc-file">File</Label>
            <Input id="doc-file" type="file" onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f && !title) setTitle(f.name);
            }} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="doc-title">Title</Label>
            <Input id="doc-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. BL No. MSCU1234567" />
          </div>
          <div className="space-y-2">
            <Label>Document Type</Label>
            <Select value={docType} onValueChange={setDocType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {docTypes.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {!lockedCustomerId && (
            <div className="space-y-2">
              <Label>Client (optional)</Label>
              <Select value={customerId || "__none"} onValueChange={(v) => setCustomerId(v === "__none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="No specific client" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No specific client</SelectItem>
                  {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="doc-notes">Notes (optional)</Label>
            <Textarea id="doc-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Uploading…" : "Upload"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
