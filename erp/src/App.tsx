import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RequireModule } from "@/components/RequireModule";
import { LoadingSplash } from "@/components/LoadingSplash";
import { ComingSoon } from "./pages/ComingSoon.tsx";
import { Boxes, Smartphone } from "lucide-react";
import Login from "./pages/Login.tsx";
import Signup from "./pages/Signup.tsx";
import Home from "./pages/Home.tsx";
import Onboarding from "./pages/Onboarding.tsx";
import Analytics from "./pages/Analytics.tsx";
import Payroll from "./pages/Payroll.tsx";
import Reports from "./pages/Reports.tsx";
import Payments from "./pages/Payments.tsx";
import Tax from "./pages/Tax.tsx";
import BalanceSheet from "./pages/BalanceSheet.tsx";
import ScheduledExpenses from "./pages/ScheduledExpenses.tsx";
import Settings from "./pages/Settings.tsx";
import MpesaSettings from "./pages/MpesaSettings.tsx";
import EmailSettings from "./pages/EmailSettings.tsx";
import Invoices from "./pages/Invoices.tsx";
import Receivables from "./pages/Receivables.tsx";
import Payables from "./pages/Payables.tsx";
import CreateInvoice from "./pages/CreateInvoice.tsx";
import InvoiceDetail from "./pages/InvoiceDetail.tsx";
import PublicPayInvoice from "./pages/PublicPayInvoice.tsx";
import Legal from "./pages/Legal.tsx";
import NotFound from "./pages/NotFound.tsx";

// Speedmove ERP pages
import DashboardRouter from "./pages/erp/dashboards/DashboardRouter.tsx";
import Customers from "./pages/erp/Customers.tsx";
import CustomerDetail from "./pages/erp/CustomerDetail.tsx";
import Accounts from "./pages/erp/Accounts.tsx";
import SalesQuotes from "./pages/erp/SalesQuotes.tsx";
import SalesQuoteForm from "./pages/erp/SalesQuoteForm.tsx";
import SalesInvoices from "./pages/erp/SalesInvoices.tsx";
import SalesInvoiceForm from "./pages/erp/SalesInvoiceForm.tsx";
import SalesInvoiceDetail from "./pages/erp/SalesInvoiceDetail.tsx";
import Receipts from "./pages/erp/Receipts.tsx";
import ErpPayments from "./pages/erp/ErpPayments.tsx";
import ErpReports from "./pages/erp/ErpReports.tsx";
import ErpSettings from "./pages/erp/ErpSettings.tsx";
import Documents from "./pages/erp/Documents.tsx";
import PublicViewDocument from "./pages/erp/PublicViewDocument.tsx";

const queryClient = new QueryClient();

// Speedmove ERP has no public marketing page — the root just sends you
// straight into the app (dashboard if signed in, login otherwise).
const RootRedirect = () => {
  const { user, loading, profileLoading } = useAuth();
  if (loading || profileLoading) {
    return <LoadingSplash />;
  }
  return <Navigate to={user ? "/home" : "/login"} replace />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public — no login required */}
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/pay/:id" element={<PublicPayInvoice />} />
            <Route path="/view-invoice/:id" element={<PublicViewDocument kind="invoice" />} />
            <Route path="/view-quote/:id" element={<PublicViewDocument kind="quote" />} />
            <Route path="/legal" element={<Legal />} />

            {/* Protected */}
            <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
            <Route path="/home" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><RequireModule module="analytics"><Analytics /></RequireModule></ProtectedRoute>} />
            <Route path="/payments" element={<ProtectedRoute><RequireModule module="payments"><ErpPayments /></RequireModule></ProtectedRoute>} />
            <Route path="/payroll" element={<ProtectedRoute><RequireModule module="payroll"><Payroll /></RequireModule></ProtectedRoute>} />
            <Route path="/tax" element={<ProtectedRoute><RequireModule module="tax" fallback={<ComingSoon title="Tax Center" description="Automated tax tracking for your business type isn't ready yet — we're working on it." icon={Boxes} />}><Tax /></RequireModule></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><RequireModule module="reports"><ErpReports /></RequireModule></ProtectedRoute>} />
            <Route path="/balance-sheet" element={<ProtectedRoute><BalanceSheet /></ProtectedRoute>} />
            <Route path="/scheduled-expenses" element={<ProtectedRoute><RequireModule module="scheduledExpenses"><ScheduledExpenses /></RequireModule></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/settings/company" element={<ProtectedRoute><ErpSettings /></ProtectedRoute>} />
            <Route path="/mpesa-settings" element={<ProtectedRoute><RequireModule module="mpesaSettings" fallback={<ComingSoon title="M-Pesa Integration" description="Automatic M-Pesa payment matching is on its way — we'll let you know when it's ready." icon={Smartphone} />}><MpesaSettings /></RequireModule></ProtectedRoute>} />
            <Route path="/email-settings" element={<ProtectedRoute><RequireModule module="emailSettings"><EmailSettings /></RequireModule></ProtectedRoute>} />

            {/* Legacy invoice routes — kept as files, unlinked from nav (superseded by the ERP routes below) */}
            <Route path="/invoices/legacy" element={<ProtectedRoute><Invoices /></ProtectedRoute>} />
            <Route path="/invoices/legacy/new" element={<ProtectedRoute><CreateInvoice /></ProtectedRoute>} />
            <Route path="/invoices/legacy/:id" element={<ProtectedRoute><InvoiceDetail /></ProtectedRoute>} />
            <Route path="/receivables" element={<ProtectedRoute><Receivables /></ProtectedRoute>} />
            <Route path="/payables" element={<ProtectedRoute><Payables /></ProtectedRoute>} />

            {/* Speedmove ERP routes */}
            <Route path="/customers" element={<ProtectedRoute><RequireModule module="customers"><Customers /></RequireModule></ProtectedRoute>} />
            <Route path="/customers/:id" element={<ProtectedRoute><RequireModule module="customers"><CustomerDetail /></RequireModule></ProtectedRoute>} />
            <Route path="/accounts" element={<ProtectedRoute><RequireModule module="accounts"><Accounts /></RequireModule></ProtectedRoute>} />
            <Route path="/quotes" element={<ProtectedRoute><RequireModule module="salesQuotes"><SalesQuotes /></RequireModule></ProtectedRoute>} />
            <Route path="/quotes/new" element={<ProtectedRoute><RequireModule module="salesQuotes"><SalesQuoteForm /></RequireModule></ProtectedRoute>} />
            <Route path="/quotes/:id/edit" element={<ProtectedRoute><RequireModule module="salesQuotes"><SalesQuoteForm /></RequireModule></ProtectedRoute>} />
            <Route path="/invoices/erp" element={<ProtectedRoute><RequireModule module="salesInvoices"><SalesInvoices /></RequireModule></ProtectedRoute>} />
            <Route path="/invoices/erp/new" element={<ProtectedRoute><RequireModule module="salesInvoices"><SalesInvoiceForm /></RequireModule></ProtectedRoute>} />
            <Route path="/invoices/erp/:id" element={<ProtectedRoute><RequireModule module="salesInvoices"><SalesInvoiceDetail /></RequireModule></ProtectedRoute>} />
            <Route path="/receipts" element={<ProtectedRoute><RequireModule module="receipts"><Receipts /></RequireModule></ProtectedRoute>} />
            <Route path="/documents" element={<ProtectedRoute><RequireModule module="documents"><Documents /></RequireModule></ProtectedRoute>} />

            {/* Legacy redirects */}
            <Route path="/dashboard" element={<Navigate to="/home" replace />} />
            <Route path="/etims-settings" element={<Navigate to="/settings" replace />} />
            <Route path="/transactions" element={<Navigate to="/payments" replace />} />
            <Route path="/employees" element={<Navigate to="/payroll?tab=employees" replace />} />
            <Route path="/payslips" element={<Navigate to="/payroll?tab=payslips" replace />} />

            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;