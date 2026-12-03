import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { LoadingSplash } from "@/components/LoadingSplash";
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
import ErpDashboard from "./pages/erp/ErpDashboard.tsx";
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
            <Route path="/home" element={<ProtectedRoute><ErpDashboard /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
            <Route path="/payments" element={<ProtectedRoute><ErpPayments /></ProtectedRoute>} />
            <Route path="/payroll" element={<ProtectedRoute><Payroll /></ProtectedRoute>} />
            <Route path="/tax" element={<ProtectedRoute><Tax /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><ErpReports /></ProtectedRoute>} />
            <Route path="/balance-sheet" element={<ProtectedRoute><BalanceSheet /></ProtectedRoute>} />
            <Route path="/scheduled-expenses" element={<ProtectedRoute><ScheduledExpenses /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/settings/company" element={<ProtectedRoute><ErpSettings /></ProtectedRoute>} />
            <Route path="/mpesa-settings" element={<ProtectedRoute><MpesaSettings /></ProtectedRoute>} />
            <Route path="/email-settings" element={<ProtectedRoute><EmailSettings /></ProtectedRoute>} />

            {/* Legacy invoice routes — kept as files, unlinked from nav (superseded by the ERP routes below) */}
            <Route path="/invoices/legacy" element={<ProtectedRoute><Invoices /></ProtectedRoute>} />
            <Route path="/invoices/legacy/new" element={<ProtectedRoute><CreateInvoice /></ProtectedRoute>} />
            <Route path="/invoices/legacy/:id" element={<ProtectedRoute><InvoiceDetail /></ProtectedRoute>} />
            <Route path="/receivables" element={<ProtectedRoute><Receivables /></ProtectedRoute>} />
            <Route path="/payables" element={<ProtectedRoute><Payables /></ProtectedRoute>} />

            {/* Speedmove ERP routes */}
            <Route path="/customers" element={<ProtectedRoute><Customers /></ProtectedRoute>} />
            <Route path="/customers/:id" element={<ProtectedRoute><CustomerDetail /></ProtectedRoute>} />
            <Route path="/accounts" element={<ProtectedRoute><Accounts /></ProtectedRoute>} />
            <Route path="/quotes" element={<ProtectedRoute><SalesQuotes /></ProtectedRoute>} />
            <Route path="/quotes/new" element={<ProtectedRoute><SalesQuoteForm /></ProtectedRoute>} />
            <Route path="/quotes/:id/edit" element={<ProtectedRoute><SalesQuoteForm /></ProtectedRoute>} />
            <Route path="/invoices/erp" element={<ProtectedRoute><SalesInvoices /></ProtectedRoute>} />
            <Route path="/invoices/erp/new" element={<ProtectedRoute><SalesInvoiceForm /></ProtectedRoute>} />
            <Route path="/invoices/erp/:id" element={<ProtectedRoute><SalesInvoiceDetail /></ProtectedRoute>} />
            <Route path="/receipts" element={<ProtectedRoute><Receipts /></ProtectedRoute>} />
            <Route path="/documents" element={<ProtectedRoute><Documents /></ProtectedRoute>} />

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