// Shared helpers for the Speedmove Logistics ERP pages (Customers,
// Suppliers, Sales Quotes/Invoices, Purchase Invoices, Receipts, Payments,
// Dashboard, Reports). Keeps currency/number formatting, FX conversion, and
// row-shape types in one place so pages don't drift from each other or from
// cloudflare-migration/erp_schema.sql.

import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";

export type Tables = Database["public"]["Tables"];
export type Company = Tables["companies"]["Row"];
export type Account = Tables["accounts"]["Row"];
export type Customer = Tables["customers"]["Row"];
export type Supplier = Tables["suppliers"]["Row"];
export type SalesQuote = Tables["sales_quotes"]["Row"];
export type SalesQuoteLineItem = Tables["sales_quote_line_items"]["Row"];
export type SalesInvoice = Tables["sales_invoices"]["Row"];
export type SalesInvoiceLineItem = Tables["sales_invoice_line_items"]["Row"];
export type PurchaseInvoice = Tables["purchase_invoices"]["Row"];
export type PurchaseInvoiceLineItem = Tables["purchase_invoice_line_items"]["Row"];
export type Receipt = Tables["receipts"]["Row"];
export type ErpPayment = Tables["erp_payments"]["Row"];
export type ExchangeRate = Tables["exchange_rates"]["Row"];
export type AuditLogEntry = Tables["audit_log"]["Row"];
export type ErpDocument = Tables["documents"]["Row"];

export const CURRENCIES = ["KES", "USD", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const todayStr = () => new Date().toISOString().slice(0, 10);

export const fmtMoney = (n: number | null | undefined, currency = "KES") =>
  `${currency} ` + new Intl.NumberFormat("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n ?? 0);

export const fmtDate = (d: string | null | undefined) => {
  if (!d) return "—";
  const date = new Date(d);
  return isNaN(date.getTime()) ? d : date.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
};

/** Fetches the singleton company row (seeded once by erp_schema.sql). */
export async function getCompany(): Promise<Company | null> {
  const { data } = await supabase.from("companies").select("*").limit(1).maybeSingle();
  return (data as Company) ?? null;
}

/** Most recent exchange_rates row for from->to on/before `asOf` (default today). */
export async function getRate(from: string, to: string, asOf = todayStr()): Promise<number> {
  if (from === to) return 1;
  const { data } = await supabase
    .from("exchange_rates")
    .select("*")
    .eq("from_currency", from)
    .eq("to_currency", to)
    .lte("date", asOf)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (data) return Number((data as ExchangeRate).rate);
  // try the inverse pair
  const { data: inv } = await supabase
    .from("exchange_rates")
    .select("*")
    .eq("from_currency", to)
    .eq("to_currency", from)
    .lte("date", asOf)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (inv) return 1 / Number((inv as ExchangeRate).rate);
  return 1; // last resort: no rate on file, treat as parity rather than crash a report
}

/** Converts an amount in `currency` to the base currency (KES) using the latest rate on/before `asOf`. */
export async function toBase(amount: number, currency: string, asOf = todayStr(), base = "KES"): Promise<number> {
  if (currency === base) return amount;
  const rate = await getRate(currency, base, asOf);
  return amount * rate;
}

export async function rpc<T = any>(fn: string, args: Record<string, any> = {}): Promise<T> {
  // Cast past the generated Database["public"]["Functions"] union — these ERP
  // RPCs (generate_quote_reference, convert_quote_to_invoice, ...) live only
  // in the Worker (cloudflare-migration/workers/api.ts), not in any
  // Postgres/D1-introspected function catalog this file's types come from.
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw new Error(error.message ?? `RPC ${fn} failed`);
  return data as T;
}

export const STATUS_BADGE: Record<string, string> = {
  unpaid: "bg-red-100 text-red-700 border-red-200",
  partially_paid: "bg-amber-100 text-amber-700 border-amber-200",
  paid: "bg-emerald-100 text-emerald-700 border-emerald-200",
  active: "bg-blue-100 text-blue-700 border-blue-200",
  accepted: "bg-emerald-100 text-emerald-700 border-emerald-200",
  expired: "bg-slate-100 text-slate-600 border-slate-200",
};

/** Derives a sales_invoices.status from its total and sum of applied receipts (client-computed, not stored redundantly). */
export function invoiceStatus(total: number, paid: number): "unpaid" | "partially_paid" | "paid" {
  if (paid <= 0) return "unpaid";
  if (paid >= total - 0.01) return "paid";
  return "partially_paid";
}

export const FREIGHT_FIELDS: { key: keyof SalesInvoice & keyof SalesQuote; label: string }[] = [
  { key: "shipment_file_ref", label: "File Ref" },
  { key: "port_of_loading", label: "Port of Loading" },
  { key: "port_of_discharge", label: "Port of Discharge" },
  { key: "vessel", label: "Vessel" },
  { key: "eta", label: "ETA" },
  { key: "hbl_no", label: "HBL No" },
  { key: "shipper", label: "Shipper" },
  { key: "consignee", label: "Consignee" },
  { key: "notify_party", label: "Notify Party" },
  { key: "packages", label: "Packages" },
  { key: "weight_kg", label: "Weight (KG)" },
  { key: "container_no_size", label: "Cont No/Size" },
  { key: "volume_cbm", label: "Volume (CBM)" },
  { key: "commodity_details", label: "Commodity Details" },
];

export function hasAnyFreightField(doc: Partial<SalesInvoice | SalesQuote>): boolean {
  return FREIGHT_FIELDS.some(({ key }) => {
    const v = (doc as any)[key];
    return v !== null && v !== undefined && String(v).trim() !== "";
  });
}

// ---------------------------------------------------------------------------
// Document repository — clearing & forwarding document categories.
// Fixed list shared by the Documents page and the Customer "Attachments" tab;
// not a DB-backed table since this business's set of document types is
// stable and doesn't need per-tenant customization (single business).
// ---------------------------------------------------------------------------

export const DOC_TYPES = [
  "Bill of Lading",
  "Delivery Order",
  "Interchange",
  "Shipping Line Account Opening",
  "Cargo Manifest",
  "Customs Entry (IDF/C63)",
  "Certificate of Origin",
  "Packing List",
  "Commercial Invoice",
  "KRA / Customs Release",
  "Other",
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export function fmtFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}
