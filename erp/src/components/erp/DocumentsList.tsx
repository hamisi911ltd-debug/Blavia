import { Download, Trash2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/use-toast";
import { documentsApi } from "@/lib/supabase";
import { ErpDocument, fmtDate, fmtFileSize } from "@/lib/erp";

interface Props {
  documents: ErpDocument[];
  onChanged: () => void;
  emptyLabel?: string;
}

export function DocumentsList({ documents, onChanged, emptyLabel = "No documents yet." }: Props) {
  const handleDownload = async (doc: ErpDocument) => {
    const { error } = await documentsApi.download(doc.id, doc.filename);
    if (error) toast({ title: "Download failed", description: error.message, variant: "destructive" });
  };

  const handleDelete = async (doc: ErpDocument) => {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    const { error } = await documentsApi.remove(doc.id);
    if (error) {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Document deleted" });
    onChanged();
  };

  if (documents.length === 0) {
    return <p className="p-6 text-center text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Size</TableHead>
          <TableHead>Uploaded</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {documents.map((doc) => (
          <TableRow key={doc.id}>
            <TableCell className="flex items-center gap-2 font-medium">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{doc.title}</span>
            </TableCell>
            <TableCell><Badge variant="outline" className="font-normal">{doc.doc_type}</Badge></TableCell>
            <TableCell className="text-muted-foreground">{fmtFileSize(doc.size_bytes)}</TableCell>
            <TableCell className="text-muted-foreground">{fmtDate(doc.created_at)}</TableCell>
            <TableCell className="text-right">
              <Button variant="ghost" size="icon" onClick={() => handleDownload(doc)} title="Download">
                <Download className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => handleDelete(doc)} title="Delete">
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
