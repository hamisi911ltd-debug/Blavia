// The business-type catalogue. Picking one in Onboarding sets
// businesses.business_type to its `slug` — everything else (which nav
// items show, what the dashboard looks like, what things are called) is
// derived from this file, not stored per-business, so improving a type's
// module list or terminology later doesn't need a migration.

export type ModuleKey =
  | "customers" | "salesQuotes" | "salesInvoices" | "receipts" | "payments"
  | "accounts" | "documents" | "payroll" | "tax" | "reports" | "analytics"
  | "scheduledExpenses" | "mpesaSettings" | "emailSettings";

export type DashboardKey = "logistics" | "retail" | "restaurant" | "services" | "generic";

export interface BusinessType {
  slug: string;
  label: string;
  /** lucide-react icon name, resolved by BusinessTypePicker */
  icon: string;
  description: string;
  modules: ModuleKey[];
  dashboard: DashboardKey;
  /** Relabels for generic ERP nouns, keyed by the generic term. */
  terms: Partial<Record<"customers" | "customer" | "invoice" | "invoices" | "quote" | "quotes", string>>;
}

const CORE_MODULES: ModuleKey[] = [
  "customers", "salesQuotes", "salesInvoices", "receipts", "payments",
  "accounts", "documents", "reports", "analytics",
];

export const BUSINESS_TYPES: BusinessType[] = [
  {
    slug: "logistics",
    label: "Logistics & Freight",
    icon: "Truck",
    description: "Freight forwarding, clearing, transport and shipping agents.",
    modules: [...CORE_MODULES, "tax"],
    dashboard: "logistics",
    terms: { customers: "Customers", customer: "Customer", invoice: "Invoice", invoices: "Invoices", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "retail",
    label: "Retail & Shop",
    icon: "ShoppingBag",
    description: "Shops, supermarkets, boutiques and general trading.",
    modules: [...CORE_MODULES, "tax"],
    dashboard: "retail",
    terms: { customers: "Customers", customer: "Customer", invoice: "Sale", invoices: "Sales", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "restaurant",
    label: "Restaurant & Cafe",
    icon: "UtensilsCrossed",
    description: "Restaurants, cafes, bars and food service.",
    modules: ["customers", "salesInvoices", "receipts", "payments", "accounts", "reports", "analytics", "payroll"],
    dashboard: "restaurant",
    terms: { customers: "Guests", customer: "Guest", invoice: "Bill", invoices: "Bills", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "services",
    label: "Professional Services",
    icon: "Briefcase",
    description: "Consultancies, law firms, agencies and freelancers.",
    modules: [...CORE_MODULES, "payroll", "tax"],
    dashboard: "services",
    terms: { customers: "Clients", customer: "Client", invoice: "Invoice", invoices: "Invoices", quote: "Proposal", quotes: "Proposals" },
  },
  {
    slug: "salon_spa",
    label: "Salon & Spa",
    icon: "Scissors",
    description: "Hair, beauty, spa and wellness businesses.",
    modules: ["customers", "salesInvoices", "receipts", "payments", "accounts", "reports", "payroll"],
    dashboard: "generic",
    terms: { customers: "Clients", customer: "Client", invoice: "Receipt", invoices: "Receipts", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "construction",
    label: "Construction & Contracting",
    icon: "HardHat",
    description: "Contractors, builders and construction firms.",
    modules: [...CORE_MODULES, "payroll", "tax", "scheduledExpenses"],
    dashboard: "generic",
    terms: { customers: "Clients", customer: "Client", invoice: "Invoice", invoices: "Invoices", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "manufacturing",
    label: "Manufacturing & Production",
    icon: "Factory",
    description: "Manufacturers, processors and producers.",
    modules: [...CORE_MODULES, "payroll", "tax", "scheduledExpenses"],
    dashboard: "generic",
    terms: { customers: "Customers", customer: "Customer", invoice: "Invoice", invoices: "Invoices", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "healthcare",
    label: "Healthcare Clinic",
    icon: "Stethoscope",
    description: "Clinics, dental practices and small healthcare providers.",
    modules: ["customers", "salesInvoices", "receipts", "payments", "accounts", "reports", "payroll"],
    dashboard: "generic",
    terms: { customers: "Patients", customer: "Patient", invoice: "Invoice", invoices: "Invoices", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "real_estate",
    label: "Real Estate & Property",
    icon: "Building2",
    description: "Property management, letting and real estate agencies.",
    modules: [...CORE_MODULES, "tax", "scheduledExpenses"],
    dashboard: "generic",
    terms: { customers: "Tenants", customer: "Tenant", invoice: "Invoice", invoices: "Invoices", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "education",
    label: "Education & Training",
    icon: "GraduationCap",
    description: "Schools, colleges and training providers.",
    modules: ["customers", "salesInvoices", "receipts", "payments", "accounts", "reports", "payroll"],
    dashboard: "generic",
    terms: { customers: "Students", customer: "Student", invoice: "Fee Invoice", invoices: "Fee Invoices", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "hospitality",
    label: "Hospitality & Tourism",
    icon: "Hotel",
    description: "Hotels, lodges, tour operators and travel agencies.",
    modules: [...CORE_MODULES, "tax"],
    dashboard: "generic",
    terms: { customers: "Guests", customer: "Guest", invoice: "Invoice", invoices: "Invoices", quote: "Quote", quotes: "Quotes" },
  },
  {
    slug: "wholesale",
    label: "Wholesale & Distribution",
    icon: "Boxes",
    description: "Wholesalers, distributors and importers.",
    modules: [...CORE_MODULES, "tax", "scheduledExpenses"],
    dashboard: "generic",
    terms: { customers: "Customers", customer: "Customer", invoice: "Invoice", invoices: "Invoices", quote: "Quote", quotes: "Quotes" },
  },
];

export const DEFAULT_BUSINESS_TYPE = BUSINESS_TYPES[0];

export function getBusinessType(slug: string | null | undefined): BusinessType {
  return BUSINESS_TYPES.find((t) => t.slug === slug) ?? DEFAULT_BUSINESS_TYPE;
}

export function moduleEnabled(businessType: BusinessType, module: ModuleKey): boolean {
  return businessType.modules.includes(module);
}
