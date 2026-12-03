import {
  House, Users, FileText, Receipt, CreditCard, Landmark, FolderOpen,
  FileBarChart2, PieChart, Calculator, Boxes, LineChart, CalendarClock,
  Smartphone, Mail, type LucideIcon,
} from "lucide-react";
import type { ModuleKey, BusinessType } from "@/lib/businessTypes";

export type NavRegistryItem = { module: ModuleKey; to: string; label: (terms: BusinessType["terms"]) => string; icon: LucideIcon; group: "sales" | "operations" | "insights" | "other" };

// One entry per ModuleKey. SideNav/MobileBottomNav filter this list down to
// whatever the current business's catalogue entry (businessTypes.ts) enables
// — this file is the only place that needs to know "customers lives at
// /customers", not every nav component separately.
export const NAV_REGISTRY: NavRegistryItem[] = [
  { module: "customers", to: "/customers", label: (t) => t.customers ?? "Customers", icon: Users, group: "sales" },
  { module: "salesQuotes", to: "/quotes", label: (t) => t.quotes ?? "Quotes", icon: FileText, group: "sales" },
  { module: "salesInvoices", to: "/invoices/erp", label: (t) => t.invoices ?? "Invoices", icon: FileText, group: "sales" },
  { module: "receipts", to: "/receipts", label: () => "Receipts", icon: Receipt, group: "sales" },
  { module: "documents", to: "/documents", label: () => "Documents", icon: FolderOpen, group: "operations" },
  { module: "accounts", to: "/accounts", label: () => "Bank & Cash Accounts", icon: Landmark, group: "operations" },
  { module: "payments", to: "/payments", label: () => "Payments", icon: CreditCard, group: "operations" },
  { module: "scheduledExpenses", to: "/scheduled-expenses", label: () => "Scheduled Expenses", icon: CalendarClock, group: "operations" },
  { module: "payroll", to: "/payroll", label: () => "Payroll", icon: Calculator, group: "operations" },
  { module: "tax", to: "/tax", label: () => "Tax Center", icon: Boxes, group: "operations" },
  { module: "reports", to: "/reports", label: () => "Reports", icon: FileBarChart2, group: "insights" },
  { module: "analytics", to: "/analytics", label: () => "Analytics", icon: PieChart, group: "insights" },
  { module: "mpesaSettings", to: "/mpesa-settings", label: () => "M-Pesa Setup", icon: Smartphone, group: "other" },
  { module: "emailSettings", to: "/email-settings", label: () => "Email Settings", icon: Mail, group: "other" },
];

export const GROUP_META: Record<"sales" | "operations" | "insights", { label: string; icon: LucideIcon }> = {
  sales: { label: "Sales", icon: Calculator },
  operations: { label: "Operations", icon: Boxes },
  insights: { label: "Insights", icon: LineChart },
};

export function enabledNavItems(businessType: BusinessType): NavRegistryItem[] {
  return NAV_REGISTRY.filter((item) => businessType.modules.includes(item.module) && item.group !== "other");
}

export { House };
