import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Shared editable line-items table for Sales Quote / Sales Invoice forms.
// Tax Code is deliberately just two options (per the business: "tax code is
// either 16% vat or none") rather than a full tax-code catalog.
export interface EditableLineItem {
  id?: string;
  description: string;
  quantity: string;
  unit_price: string;
  tax_rate_pct: string;
}

export const emptyLineItem = (): EditableLineItem => ({
  description: "", quantity: "1", unit_price: "0", tax_rate_pct: "0",
});

export const lineSubtotal = (it: EditableLineItem) => (Number(it.quantity) || 0) * (Number(it.unit_price) || 0);
export const lineTaxAmount = (it: EditableLineItem) => lineSubtotal(it) * ((Number(it.tax_rate_pct) || 0) / 100);
export const lineTotal = (it: EditableLineItem) => lineSubtotal(it) + lineTaxAmount(it);

const money = (n: number) => n.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface LineItemsTableProps {
  items: EditableLineItem[];
  currency: string;
  onChange: (items: EditableLineItem[]) => void;
}

export function LineItemsTable({ items, currency, onChange }: LineItemsTableProps) {
  const addItem = () => onChange([...items, emptyLineItem()]);
  const removeItem = (i: number) => onChange(items.filter((_, idx) => idx !== i));
  const updateItem = (i: number, patch: Partial<EditableLineItem>) =>
    onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  const subtotal = items.reduce((s, it) => s + lineSubtotal(it), 0);
  const taxTotal = items.reduce((s, it) => s + lineTaxAmount(it), 0);
  const grandTotal = subtotal + taxTotal;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Line Items</h2>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Unit Price</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2 text-left">Tax Code</th>
              <th className="px-3 py-2 text-right">Tax Amount</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="w-9 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i} className="border-b border-border last:border-b-0">
                <td className="px-3 py-2">
                  <Input
                    placeholder="Description"
                    value={it.description}
                    onChange={(e) => updateItem(i, { description: e.target.value })}
                    className="h-9 min-w-[180px]"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    value={it.quantity}
                    onChange={(e) => updateItem(i, { quantity: e.target.value })}
                    className="h-9 w-20 text-right"
                  />
                </td>
                <td className="px-3 py-2">
                  <Input
                    type="number"
                    value={it.unit_price}
                    onChange={(e) => updateItem(i, { unit_price: e.target.value })}
                    className="h-9 w-28 text-right"
                  />
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">
                  {money(lineSubtotal(it))} <span className="text-xs">{currency}</span>
                </td>
                <td className="px-3 py-2">
                  <select
                    className="h-9 w-32 rounded-md border border-input bg-background px-2 text-sm"
                    value={it.tax_rate_pct}
                    onChange={(e) => updateItem(i, { tax_rate_pct: e.target.value })}
                  >
                    <option value="0">None</option>
                    <option value="16">16% VAT</option>
                  </select>
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-muted-foreground">
                  {money(lineTaxAmount(it))}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums">
                  {money(lineTotal(it))} <span className="text-xs text-muted-foreground">{currency}</span>
                </td>
                <td className="px-2 py-2">
                  <Button type="button" variant="ghost" size="icon" onClick={() => removeItem(i)}>
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="relative">
        <Button type="button" variant="outline" size="sm" onClick={addItem} className="gap-1">
          <Plus className="h-3.5 w-3.5" /> Add line
        </Button>
      </div>

      <div className="ml-auto flex max-w-xs flex-col gap-1 border-t border-border pt-3 text-sm">
        <div className="flex justify-between text-muted-foreground"><span>Sub Total</span><span className="tabular-nums">{currency} {money(subtotal)}</span></div>
        <div className="flex justify-between text-muted-foreground"><span>Tax</span><span className="tabular-nums">{currency} {money(taxTotal)}</span></div>
        <div className="flex justify-between text-base font-semibold"><span>Total</span><span className="tabular-nums">{currency} {money(grandTotal)}</span></div>
      </div>
    </div>
  );
}
