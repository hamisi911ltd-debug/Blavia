import { useEffect, useMemo, useState } from "react";
import { FolderOpen, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { ErpDocument, Customer } from "@/lib/erp";
import { DocumentsList } from "@/components/erp/DocumentsList";
import { UploadDocumentDialog } from "@/components/erp/UploadDocumentDialog";
import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType } from "@/lib/businessTypes";

// Repository navigation by document type — categories come from the
// business's own type (see lib/businessTypes.ts docTypes), e.g. Bill of
// Lading/Cargo Manifest for Logistics vs Purchase Order/Delivery Note for
// Retail, so the repository matches what that kind of business actually
// files. Per-client files live on the Customer Detail page's Attachments
// tab, which reuses the same documents table filtered by customer_id
// instead of type.
const Documents = () => {
  const { business } = useAuth();
  const docTypes = getBusinessType(business?.business_type).docTypes;
  const [all, setAll] = useState<ErpDocument[]>([]);
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [activeType, setActiveType] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    const [{ data: docs }, { data: custs }] = await Promise.all([
      supabase.from("documents").select("*").order("created_at", { ascending: false }),
      supabase.from("customers").select("*"),
    ]);
    setAll((docs as ErpDocument[]) ?? []);
    setCustomers(Object.fromEntries(((custs as Customer[]) ?? []).map((c) => [c.id, c])));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    all.forEach((d) => m.set(d.doc_type, (m.get(d.doc_type) ?? 0) + 1));
    return m;
  }, [all]);

  const filtered = useMemo(() => {
    let rows = activeType === "All" ? all : all.filter((d) => d.doc_type === activeType);
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((d) =>
        d.title.toLowerCase().includes(q) ||
        d.filename.toLowerCase().includes(q) ||
        (d.customer_id && customers[d.customer_id]?.name.toLowerCase().includes(q))
      );
    }
    return rows;
  }, [all, activeType, search, customers]);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Documents</h1>
            <p className="mt-1 text-sm text-muted-foreground">Document repository, by type.</p>
          </div>
          <Button onClick={() => setUploadOpen(true)}><Plus className="mr-2 h-4 w-4" />Upload Document</Button>
        </header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_1fr]">
          {/* Category navigation */}
          <Card className="h-fit rounded-xl border border-border p-2 shadow-card lg:sticky lg:top-4">
            <button
              onClick={() => setActiveType("All")}
              className={cn(
                "flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                activeType === "All" ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted/60"
              )}
            >
              <span className="flex items-center gap-2"><FolderOpen className="h-4 w-4" />All Documents</span>
              <span className="text-xs text-muted-foreground">{all.length}</span>
            </button>
            {docTypes.map((t) => (
              <button
                key={t}
                onClick={() => setActiveType(t)}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium transition-colors",
                  activeType === t ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted/60"
                )}
              >
                <span className="truncate">{t}</span>
                <span className="text-xs text-muted-foreground">{counts.get(t) ?? 0}</span>
              </button>
            ))}
          </Card>

          {/* Document list */}
          <Card className="overflow-hidden rounded-xl border border-border shadow-card">
            <div className="flex items-center gap-2 border-b border-border p-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title, filename, or client…"
                className="border-0 shadow-none focus-visible:ring-0"
              />
            </div>
            <div className="overflow-x-auto">
              {loading ? (
                <p className="p-6 text-center text-sm text-muted-foreground">Loading…</p>
              ) : (
                <DocumentsList documents={filtered} onChanged={load} />
              )}
            </div>
          </Card>
        </div>
      </div>

      <UploadDocumentDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploaded={load}
        defaultDocType={activeType !== "All" ? activeType : undefined}
      />
    </AppShell>
  );
};

export default Documents;
