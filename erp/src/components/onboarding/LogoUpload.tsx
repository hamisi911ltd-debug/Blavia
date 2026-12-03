import { useRef, useState } from "react";
import { Building2, Upload, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/use-toast";
import { uploadLogo } from "@/lib/branding";

interface LogoUploadProps {
  logoUrl: string | null;
  onUploaded: (url: string) => void;
}

export const LogoUpload = ({ logoUrl, onUploaded }: LogoUploadProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please choose an image file", variant: "destructive" });
      return;
    }
    setUploading(true);
    const { url, error } = await uploadLogo(file);
    setUploading(false);
    if (error || !url) {
      toast({ title: "Couldn't upload logo", description: error ?? undefined, variant: "destructive" });
      return;
    }
    onUploaded(url);
  };

  return (
    <div className="flex items-center gap-4">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/30">
        {logoUrl ? (
          <img src={logoUrl} alt="Business logo" className="h-full w-full object-contain" />
        ) : (
          <Building2 className="h-7 w-7 text-muted-foreground/40" />
        )}
      </div>
      <div className="flex-1">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium hover:bg-muted/50 disabled:opacity-60"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploading ? "Uploading…" : logoUrl ? "Change logo" : "Upload logo"}
        </button>
        <p className="mt-1 text-[11px] text-muted-foreground">PNG or JPG. Shown on invoices, quotes and in the app.</p>
      </div>
    </div>
  );
};
