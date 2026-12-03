import { useMemo, useState } from "react";
import {
  Truck, ShoppingBag, UtensilsCrossed, Briefcase, Scissors, HardHat, Factory,
  Stethoscope, Building2, GraduationCap, Hotel, Boxes, Search, Check, type LucideIcon,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BUSINESS_TYPES, type BusinessType } from "@/lib/businessTypes";

const ICONS: Record<string, LucideIcon> = {
  Truck, ShoppingBag, UtensilsCrossed, Briefcase, Scissors, HardHat, Factory,
  Stethoscope, Building2, GraduationCap, Hotel, Boxes,
};

interface BusinessTypePickerProps {
  value: string | null;
  onChange: (slug: string) => void;
}

export const BusinessTypePicker = ({ value, onChange }: BusinessTypePickerProps) => {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BUSINESS_TYPES;
    return BUSINESS_TYPES.filter(
      (t) => t.label.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search business types…"
          className="pl-9"
        />
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {filtered.map((t: BusinessType) => {
          const Icon = ICONS[t.icon] ?? Boxes;
          const selected = value === t.slug;
          return (
            <button
              key={t.slug}
              type="button"
              onClick={() => onChange(t.slug)}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
                selected
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:border-primary/40 hover:bg-muted/40"
              )}
            >
              <div className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              )}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-foreground">{t.label}</p>
                  {selected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
              </div>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <p className="col-span-full py-6 text-center text-sm text-muted-foreground">
            No business type matches "{query}".
          </p>
        )}
      </div>
    </div>
  );
};
