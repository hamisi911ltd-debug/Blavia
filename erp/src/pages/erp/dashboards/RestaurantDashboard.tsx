import { Link } from "react-router-dom";
import { Wallet, UtensilsCrossed, TrendingDown, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType } from "@/lib/businessTypes";
import { useErpSummary } from "@/lib/erpSummary";
import { fmtMoney, todayStr } from "@/lib/erp";

const RestaurantDashboard = () => {
  const { business } = useAuth();
  const type = getBusinessType(business?.business_type);
  const summary = useErpSummary();
  const today = todayStr();
  const todaysBills = summary.salesInvoices.filter((inv) => inv.issue_date === today);
  const todaysTotal = todaysBills.reduce((s, inv) => s + (summary.salesInvoiceTotals.get(inv.id) ?? 0), 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
            {business?.business_name ?? "Dashboard"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {type.label} &middot; {summary.loading ? "Loading…" : `as of ${today}`}
          </p>
        </header>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><UtensilsCrossed className="h-3.5 w-3.5" /> Today's Bills</div>
            <p className="text-lg font-bold tabular-nums">{todaysBills.length}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Wallet className="h-3.5 w-3.5" /> Today's Revenue</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(todaysTotal, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Wallet className="h-3.5 w-3.5" /> Revenue (mo.)</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.incomeThisMonth, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><TrendingDown className="h-3.5 w-3.5" /> Expenses (mo.)</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.expensesTotal, "KES")}</p>
          </Card>
        </div>

        <Card className="rounded-xl border border-border p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold"><Users className="h-4 w-4" /> Recent Bills</h2>
            <Link to="/invoices/erp" className="text-xs font-medium text-primary hover:underline">View all</Link>
          </div>
          <div className="space-y-1">
            {summary.recentInvoices.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No bills yet.</p>}
            {summary.recentInvoices.map((inv) => (
              <Link key={inv.id} to={`/invoices/erp/${inv.id}`} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-muted/40">
                <span className="font-medium">{inv.number}</span>
                <span className="tabular-nums">{fmtMoney(summary.salesInvoiceTotals.get(inv.id) ?? 0, inv.currency)}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
};

export default RestaurantDashboard;
