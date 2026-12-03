import { Link } from "react-router-dom";
import { Wallet, Receipt as ReceiptIcon, TrendingUp, TrendingDown } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType } from "@/lib/businessTypes";
import { enabledNavItems } from "@/lib/navRegistry";
import { useErpSummary } from "@/lib/erpSummary";
import { fmtMoney, fmtDate, todayStr } from "@/lib/erp";

// Covers every business type that doesn't (yet) have a bespoke dashboard —
// same underlying data as the flagship dashboards (useErpSummary), just a
// leaner layout: four KPI tiles, quick links to whatever modules this
// business type has enabled, and a recent-activity list using its terms
// (e.g. "Patients"/"Guests"/"Clients" instead of a hardcoded "Customers").
const GenericDashboard = () => {
  const { business } = useAuth();
  const type = getBusinessType(business?.business_type);
  const summary = useErpSummary();
  const quickLinks = enabledNavItems(type);

  return (
    <AppShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
            {business?.business_name ?? "Dashboard"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {type.label} &middot; {summary.loading ? "Loading…" : `as of ${todayStr()}`}
          </p>
        </header>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Wallet className="h-3.5 w-3.5" /> Cash</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.cashTotal, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><ReceiptIcon className="h-3.5 w-3.5" /> Outstanding</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.arTotal, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><TrendingUp className="h-3.5 w-3.5" /> Income (mo.)</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.incomeThisMonth, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><TrendingDown className="h-3.5 w-3.5" /> Expenses (mo.)</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.expensesTotal, "KES")}</p>
          </Card>
        </div>

        <Card className="rounded-xl border border-border p-4 shadow-card">
          <h2 className="mb-3 text-sm font-semibold">Quick links</h2>
          <div className="flex flex-wrap gap-2">
            {quickLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted/50"
              >
                {item.label(type.terms)}
              </Link>
            ))}
          </div>
        </Card>

        <Card className="rounded-xl border border-border p-4 shadow-card">
          <h2 className="mb-3 text-sm font-semibold">Recent {type.terms.invoices ?? "Invoices"}</h2>
          <div className="space-y-1">
            {summary.recentInvoices.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">Nothing yet.</p>
            )}
            {summary.recentInvoices.map((inv) => (
              <Link
                key={inv.id}
                to={`/invoices/erp/${inv.id}`}
                className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-muted/40"
              >
                <span className="font-medium">{inv.number}</span>
                <span className="text-muted-foreground">{fmtDate(inv.issue_date)}</span>
                <span className="tabular-nums">{fmtMoney(summary.salesInvoiceTotals.get(inv.id) ?? 0, inv.currency)}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
};

export default GenericDashboard;
