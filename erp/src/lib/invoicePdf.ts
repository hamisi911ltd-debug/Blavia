// Print/PDF template for Sales Quotes and Sales Invoices, following the same
// "open a new window, write styled HTML, window.print()" technique as
// printTableAsPdf in exporters.ts (no heavy PDF library). One parameterized
// template shared by both document kinds, per the PRD's layout spec
// (reverse-engineered from an "Allports Shipping Services" reference
// invoice) — rethemed to Speedmove Logistics' brand red instead of the
// reference's blue, now rethemed again to Blavia Finance's brand teal.
import QRCode from "qrcode";
import type { Company, Customer, SalesInvoice, SalesQuote, SalesInvoiceLineItem, SalesQuoteLineItem, Receipt, Account } from "@/lib/erp";
import { FREIGHT_FIELDS, hasAnyFreightField, fmtDate } from "@/lib/erp";

// Brand teal sampled from public/branding/blavia-logo.png (~#2DD4C4).
const BRAND = "#1FB8A8";
const BRAND_DARK = "#146B62";

type Kind = "invoice" | "quote";

interface LineItemView {
  description: string;
  quantity: number;
  unit_price: number;
  tax_rate_pct: number;
  amount: number;
}

export interface InvoicePdfOptions {
  kind: Kind;
  company: Company | null;
  customer: Customer | null;
  doc: SalesInvoice | SalesQuote;
  lineItems: (SalesInvoiceLineItem | SalesQuoteLineItem)[];
  receipts?: Receipt[]; // applied receipts, invoices only — used for Amount Due
  preparedByName?: string;
  // The specific bank/cash account this document should be paid into
  // (doc.bank_account_id resolved to a row). When absent, the Bank Details
  // block falls back to the company's own bank fields.
  bankAccount?: Account | null;
}

function normalizeLineItems(_kind: Kind, items: (SalesInvoiceLineItem | SalesQuoteLineItem)[]): LineItemView[] {
  // Quotes and invoices share the same line-item shape (Description/Qty/Unit
  // Price/Tax Rate/Amount) — quotes used to be description+amount only, but
  // got the same columns added in erp_schema_v4.sql.
  return (items as any[]).map((li) => ({
    description: li.description,
    quantity: Number(li.quantity) || 1,
    unit_price: Number(li.unit_price) || Number(li.amount) || 0,
    tax_rate_pct: Number(li.tax_rate_pct) || 0,
    amount: Number(li.amount) || 0,
  }));
}

const taxLabel = (pct: number) => (pct > 0 ? `${pct % 1 === 0 ? pct.toFixed(0) : pct}% VAT` : "None");

function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

const money = (n: number, currency: string) =>
  `${currency} ${new Intl.NumberFormat("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0)}`;

export async function openInvoicePdf(opts: InvoicePdfOptions): Promise<void> {
  const html = await renderInvoicePdfHtml(opts);
  const win = window.open("", "_blank", "width=900,height=1100");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 350);
}

export async function renderInvoicePdfHtml(opts: InvoicePdfOptions): Promise<string> {
  const { kind, company, customer, doc, receipts = [], bankAccount } = opts;
  const isInvoice = kind === "invoice";
  const inv = doc as SalesInvoice;
  const quote = doc as SalesQuote;
  const currency = doc.currency || "KES";
  const number = isInvoice ? inv.number : quote.reference;
  const lineItems = normalizeLineItems(kind, opts.lineItems);

  const subtotal = lineItems.reduce((s, li) => s + li.quantity * li.unit_price, 0);
  const tax = lineItems.reduce((s, li) => s + li.quantity * li.unit_price * (li.tax_rate_pct / 100), 0);
  const total = subtotal + tax;
  const paid = receipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const amountDue = total - paid;

  const status = isInvoice
    ? paid >= total - 0.01
      ? "PAID"
      : paid > 0
        ? "PARTIALLY PAID"
        : "UNPAID"
    : null;
  const statusColor = status === "PAID" ? "#047857" : status === "PARTIALLY PAID" ? "#b45309" : "#b91c1c";

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const publicPath = isInvoice ? `/view-invoice/${inv.id}` : `/view-quote/${quote.id}`;
  const qrDataUrl = await QRCode.toDataURL(`${origin}${publicPath}`, { margin: 1, width: 160 }).catch(() => "");

  const logoHtml = company?.logo_url
    ? `<img src="${esc(company.logo_url)}" alt="${esc(company?.name ?? "")}" style="max-height:64px;max-width:220px;object-fit:contain" />`
    : `<div style="font-size:22px;font-weight:800;letter-spacing:.02em;color:${BRAND}">${esc(company?.name ?? "Your Company")}</div>`;

  const contactLines = [
    company?.address ? `<span class="addr-line">${esc(company.address)}</span>` : null,
    company?.locations && company.locations !== company?.address ? esc(company.locations) : null,
    company?.email ? `Email: ${esc(company.email)}` : null,
    company?.phone ? `Tel: ${esc(company.phone)}` : null,
    company?.website ? `Web: ${esc(company.website)}` : null,
  ].filter(Boolean).join("<br/>");

  const showFreight = hasAnyFreightField(doc);
  const freightPairs = FREIGHT_FIELDS
    .map(({ key, label }) => ({ label, value: (doc as any)[key] }))
    .filter(({ value }) => value !== null && value !== undefined && String(value).trim() !== "")
    .map(({ label, value }) => ({ label, value: String(value) }));
  const freightRows = showFreight ? chunk3(freightPairs) : [];

  const taxGroups = new Map<number, { vat: number; net: number }>();
  for (const li of lineItems) {
    const net = li.quantity * li.unit_price;
    const vat = net * (li.tax_rate_pct / 100);
    const g = taxGroups.get(li.tax_rate_pct) ?? { vat: 0, net: 0 };
    g.vat += vat; g.net += net;
    taxGroups.set(li.tax_rate_pct, g);
  }

  const vatSummaryRows = [...taxGroups.entries()]
    .map(([rate, g]) => `<tr><td>${taxLabel(rate)}</td><td class="r">${money(g.vat, currency)}</td><td class="r">${money(g.net, currency)}</td></tr>`)
    .join("");

  const lineItemRows = lineItems
    .map((li) => {
      const net = li.quantity * li.unit_price;
      const vat = net * (li.tax_rate_pct / 100);
      return `<tr>
        <td>${esc(li.description)}</td>
        <td class="r">${li.quantity}</td>
        <td class="r">${money(li.unit_price, currency)}</td>
        <td class="r">${money(net, currency)}</td>
        <td>${taxLabel(li.tax_rate_pct)}</td>
        <td class="r">${money(vat, currency)}</td>
        <td class="r">${money(net + vat, currency)}</td>
      </tr>`;
    })
    .join("");

  const heading = isInvoice ? `Invoice ${esc(number)}` : `Quote ${esc(number)}`;

  return `<!doctype html><html><head><meta charset="utf-8"/><title>${heading}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, 'Segoe UI', system-ui, sans-serif; color: #0f172a; padding: 0; margin: 0; }
    .wrap { max-width: 800px; margin: 0 auto; padding: 24px; }
    .letterhead { display:flex; justify-content:space-between; align-items:center; gap:24px; padding-bottom:14px; border-bottom:3px solid ${BRAND}; }
    .letterhead-brand { display:flex; align-items:center; gap:14px; }
    .letterhead-logo { display:flex; align-items:center; min-height:56px; }
    .letterhead-name-block .company-name { text-align:left; font-weight:800; font-size:21px; margin:0; color:#0f172a; letter-spacing:.01em; }
    .letterhead-name-block .pin-line { text-align:left; font-size:10.5px; color:#64748b; margin-top:2px; }
    .header-contact { text-align:right; font-size:11px; color:#475569; line-height:1.65; }
    .header-contact .addr-line { color:#0f172a; font-weight:600; margin-bottom:2px; }
    .heading-row { display:flex; justify-content:space-between; align-items:center; margin:16px 0 18px; }
    .heading { font-size:24px; font-weight:800; text-align:center; flex:1; color:${BRAND_DARK}; }
    .qr-box { text-align:center; font-size:9px; color:#64748b; }
    .two-col { display:flex; justify-content:space-between; gap:24px; margin-bottom:18px; }
    .invoice-to-label { font-weight:700; font-size:12px; margin-bottom:4px; }
    .cust-name { font-weight:700; font-size:13px; }
    .addr { font-size:12px; color:#334155; white-space:pre-line; }
    .meta { text-align:right; font-size:12px; }
    .meta div { margin-bottom:3px; }
    .meta b { color:#0f172a; }
    .status-badge { font-weight:800; }
    .section-title { font-size:12px; font-weight:800; letter-spacing:.05em; margin:14px 0 6px; color:${BRAND_DARK}; }
    .shipment-table { width:100%; border-collapse:collapse; border:1px solid #e2e8f0; margin-bottom:16px; }
    .shipment-table td { border:1px solid #e2e8f0; padding:5px 8px; font-size:11px; vertical-align:top; }
    .shipment-table td.lbl { font-weight:700; color:#475569; width:16%; background:#f8fafc; }
    .shipment-table td.val { width:17.3%; }
    table.items { width:100%; border-collapse:collapse; margin-bottom:14px; }
    table.items th { text-align:left; font-size:10.5px; text-transform:uppercase; letter-spacing:.04em; color:#64748b; padding:7px 6px; border-bottom:2px solid #e2e8f0; }
    table.items td { padding:7px 6px; font-size:12px; border-bottom:1px solid #f1f5f9; font-variant-numeric: tabular-nums; }
    .r { text-align:right; }
    .bottom-row { display:flex; justify-content:space-between; gap:20px; margin-bottom:18px; }
    .vat-summary { font-size:11px; border-collapse:collapse; width:100%; }
    .vat-summary th, .vat-summary td { padding:5px 8px; border-bottom:1px solid #e2e8f0; }
    .vat-summary th { text-align:left; color:#64748b; font-size:10px; text-transform:uppercase; }
    .totals-box { width:260px; border:1px solid #e2e8f0; border-radius:6px; overflow:hidden; align-self:flex-start; }
    .totals-box .row { display:flex; justify-content:space-between; padding:6px 12px; font-size:12px; border-bottom:1px solid #e2e8f0; }
    .totals-box .total { background:${BRAND}; color:#fff; font-weight:800; }
    .totals-box .due { background:#fee2e2; color:#b91c1c; font-weight:800; }
    .bank-sig { display:flex; justify-content:space-between; gap:24px; margin-top:20px; }
    .bank-block { font-size:11px; line-height:1.6; }
    .bank-block b { display:block; font-size:12px; margin-bottom:3px; }
    .sign-cols { display:flex; gap:16px; margin-top:26px; font-size:11px; }
    .sign-cols div { flex:1; border-top:1px solid #94a3b8; padding-top:4px; color:#475569; }
    .footer-note { text-align:center; font-size:10px; color:#94a3b8; margin-top:26px; }
    .brand-bar { height:10px; background:${BRAND}; margin-top:10px; }
    @media print { .brand-bar { position:fixed; left:0; right:0; bottom:0; margin:0; } }
  </style>
  </head><body>
  <div class="wrap">
    <div class="letterhead">
      <div class="letterhead-brand">
        <div class="letterhead-logo">${logoHtml}</div>
        <div class="letterhead-name-block">
          <div class="company-name">${esc(company?.name ?? "Your Business")}</div>
          <div class="pin-line">PIN NO (VAT NO): ${esc(company?.pin_no ?? "-")}</div>
        </div>
      </div>
      <div class="header-contact">${contactLines}</div>
    </div>

    <div class="heading-row">
      <div style="width:70px"></div>
      <div class="heading">${heading}</div>
      <div class="qr-box" style="width:90px">
        ${qrDataUrl ? `<img src="${qrDataUrl}" width="70" height="70" />` : ""}
        <div>Scan to open ${isInvoice ? "invoice" : "quote"}</div>
      </div>
    </div>

    <div class="two-col">
      <div>
        <div class="invoice-to-label">${isInvoice ? "Invoice To" : "Quote To"}</div>
        <div class="cust-name">${esc(customer?.name ?? "—")}</div>
        <div class="addr">${esc(customer?.billing_address ?? "")}</div>
      </div>
      <div class="meta">
        <div><b>${isInvoice ? "Invoice Date" : "Issue Date"}:</b> ${fmtDate(doc.issue_date)}</div>
        ${isInvoice ? `<div><b>Due Date:</b> ${fmtDate(inv.due_date)}</div>` : `<div><b>Expiry Date:</b> ${fmtDate(quote.expiry_date)}</div>`}
        ${doc.shipment_file_ref ? `<div><b>File Ref:</b> ${esc(doc.shipment_file_ref)}</div>` : ""}
        <div><b>Cust PIN:</b> ${esc((customer as any)?.pin_no ?? "-")}</div>
        <div><b>Currency:</b> ${esc(currency)}</div>
        ${status ? `<div><b>Status:</b> <span class="status-badge" style="color:${statusColor}">${status}</span></div>` : ""}
      </div>
    </div>

    ${showFreight ? `
    <div class="section-title">SHIPMENT DETAILS</div>
    <table class="shipment-table"><tbody>
      ${freightRows.map((row) => `<tr>${row.map(({ label, value }) => `<td class="lbl">${esc(label)}</td><td class="val">${esc(value)}</td>`).join("")}</tr>`).join("")}
    </tbody></table>` : ""}

    <table class="items">
      <thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit Price</th><th class="r">Total</th><th>Tax Code</th><th class="r">Tax Amount</th><th class="r">Total</th></tr></thead>
      <tbody>${lineItemRows}</tbody>
    </table>

    ${isInvoice ? `
    <div class="bottom-row">
      <table class="vat-summary">
        <caption style="text-align:left;font-size:11px;font-weight:700;margin-bottom:4px">VAT Summary</caption>
        <thead><tr><th>Rate</th><th>VAT</th><th>NET</th></tr></thead>
        <tbody>
          ${vatSummaryRows}
          <tr style="font-weight:700"><td>TOTALS</td><td class="r">${money(tax, currency)}</td><td class="r">${money(subtotal, currency)}</td></tr>
        </tbody>
      </table>
      <div class="totals-box">
        <div class="row"><span>Sub Total</span><span>${money(subtotal, currency)}</span></div>
        <div class="row"><span>Tax</span><span>${money(tax, currency)}</span></div>
        <div class="row total"><span>Total</span><span>${money(total, currency)}</span></div>
        <div class="row due"><span>Amount Due</span><span>${money(amountDue, currency)}</span></div>
      </div>
    </div>` : `
    <div class="bottom-row">
      <div></div>
      <div class="totals-box">
        <div class="row"><span>Sub Total</span><span>${money(subtotal, currency)}</span></div>
        <div class="row total"><span>Total</span><span>${money(total, currency)}</span></div>
      </div>
    </div>`}

    <div class="bank-sig">
      <div class="bank-block">
        ${bankAccount ? `
        <b>Bank Details — Pay Into</b>
        Account Name: ${esc(company?.name ?? "-")}<br/>
        Account: ${esc(bankAccount.name)} (${esc(bankAccount.currency)})<br/>
        Bank: ${esc(bankAccount.bank_name ?? "-")}<br/>
        Branch: ${esc(bankAccount.branch ?? "-")}<br/>
        Account No: ${esc(bankAccount.account_number ?? "-")}<br/>
        SWIFT Code: ${esc(bankAccount.swift_code ?? "-")}<br/>
        <span style="color:#64748b">Please remit in ${esc(bankAccount.currency)} to this account — document currency is ${esc(currency)}.</span>
        ` : `
        <b>Bank Details</b>
        Bank: ${esc(company?.bank_name ?? "-")}<br/>
        Name: ${esc(company?.name ?? "-")}<br/>
        Branch: ${esc(company?.branch ?? "-")}<br/>
        KES Account: ${esc(company?.kes_account ?? "-")}<br/>
        USD Account: ${esc(company?.usd_account ?? "-")}<br/>
        SWIFT Code: ${esc(company?.swift_code ?? "-")}
        `}
      </div>
    </div>

    <div class="sign-cols">
      <div>Prepared by: ${esc(opts.preparedByName ?? "")}</div>
      <div>Checked by: ____________________</div>
      <div>Authorised by: ____________________</div>
    </div>

    <div class="footer-note">System Generated ${isInvoice ? "Invoice" : "Quote"} &middot; ${new Date().toLocaleString("en-KE")}</div>
  </div>
  <div class="brand-bar"></div>
  </body></html>`;
}

// Groups label/value pairs 3-per-row (matching the reference layout's
// compact 3-column bordered table of label/value pairs).
function chunk3(pairs: { label: string; value: string }[]): { label: string; value: string }[][] {
  const rows: { label: string; value: string }[][] = [];
  for (let i = 0; i < pairs.length; i += 3) rows.push(pairs.slice(i, i + 3));
  return rows;
}
