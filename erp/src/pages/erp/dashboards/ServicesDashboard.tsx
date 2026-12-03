import { Link } from "react-router-dom";
import { Briefcase, FileText, Wallet, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType } from "@/lib/businessTypes";
import { useErpSummary } from "@/lib/erpSummary";
import { fmtMoney, fmtDate, todayStr } from "@/lib/erp";

const ServicesDashboard = () => {
  const { business } = useAuth();
  const type = getBusinessType(business?.business_type);
  const summary = useErpSummary();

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
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><FileText className="h-3.5 w-3.5" /> Unbilled / AR</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.arTotal, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><TrendingUp className="h-3.5 w-3.5" /> Billed (mo.)</div>
            <p className="text-lg font-bold tabular-nums">{fmtMoney(summary.incomeThisMonth, "KES")}</p>
          </Card>
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Briefcase className="h-3.5 w-3.5" /> Open Proposals</div>
            <p className="text-lg font-bold tabular-nums">{summary.unpaidInvoices.length}</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent Invoices</h2>
              <Link to="/invoices/erp" className="text-xs font-medium text-primary hover:underline">View all</Link>
            </div>
            <div className="space-y-1">
              {summary.recentInvoices.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No invoices yet.</p>}
              {summary.recentInvoices.map((inv) => (
                <Link key={inv.id} to={`/invoices/erp/${inv.id}`} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-muted/40">
                  <span className="font-medium">{inv.number}</span>
                  <span className="text-muted-foreground">{fmtDate(inv.issue_date)}</span>
                  <span className="tabular-nums">{fmtMoney(summary.salesInvoiceTotals.get(inv.id) ?? 0, inv.currency)}</span>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="rounded-xl border border-border p-4 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Proposals</h2>
              <Link to="/quotes" className="text-xs font-medium text-primary hover:underline">View all</Link>
            </div>
            <p className="py-4 text-center text-sm text-muted-foreground">See the Proposals page for the full list.</p>
          </Card>
        </div>
      </div>
    </AppShell>
  );
};

export default ServicesDashboard;
