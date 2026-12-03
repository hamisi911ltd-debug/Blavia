import { Link } from "react-router-dom";
import { Wallet, ShoppingBag, TrendingUp, TrendingDown, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType } from "@/lib/businessTypes";
import { useErpSummary } from "@/lib/erpSummary";
import { fmtMoney, todayStr } from "@/lib/erp";

const RetailDashboard = () => {
  const { business } = useAuth();
  const type = getBusinessType(business?.business_type);
  const summary = useErpSummary();
  const today = todayStr();
  const todaysSales = summary.salesInvoices
    .filter((inv) => inv.issue_date === today)
    .reduce((s, inv) => s + (summary.salesInvoiceTotals.get(inv.id) ?? 0), 0);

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
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><ShoppingBag className="h-3.5 w-3.5" /> Today's Sales</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(todaysSales, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Wallet className="h-3.5 w-3.5" /> Cash on Hand</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.cashTotal, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><TrendingUp className="h-3.5 w-3.5" /> Sales (mo.)</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.incomeThisMonth, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><TrendingDown className="h-3.5 w-3.5" /> Expenses (mo.)</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.expensesTotal, "KES")}</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold"><ShoppingBag className="h-4 w-4" /> Recent Sales</h2>
              <Link to="/invoices/erp" className="text-xs font-medium text-primary hover:underline">View all</Link>
            </div>
            <div className="space-y-1">
              {summary.recentInvoices.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No sales yet.</p>}
              {summary.recentInvoices.map((inv) => (
                <Link key={inv.id} to={`/invoices/erp/${inv.id}`} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-muted/40">
                  <span className="font-medium">{inv.number}</span>
                  <span className="tabular-nums">{fmtMoney(summary.salesInvoiceTotals.get(inv.id) ?? 0, inv.currency)}</span>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="rounded-xl border border-border p-4 shadow-card">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold"><Users className="h-4 w-4" /> Outstanding Balances</h2>
            <div className="space-y-1">
              {summary.unpaidInvoices.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Nothing outstanding.</p>}
              {summary.unpaidInvoices.slice(0, 5).map((inv) => (
                <Link key={inv.id} to={`/invoices/erp/${inv.id}`} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-muted/40">
                  <span className="font-medium">{inv.number}</span>
                  <span className="tabular-nums">{fmtMoney(summary.kesByInvoice.get(inv.id) ?? 0, "KES")}</span>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
};

export default RetailDashboard;
