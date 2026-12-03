import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Eye, EyeOff, Users, FileText, Receipt, BarChart3 } from "lucide-react";

const logo = "/branding/speedmove-logo.png";

const FEATURES = [
  { icon: Users, text: "Customers & suppliers in one place" },
  { icon: FileText, text: "Branded quotes and invoices, PDF-ready" },
  { icon: Receipt, text: "Receipts and payments that reconcile themselves" },
  { icon: BarChart3, text: "Live balance sheet and P&L, no spreadsheets" },
];

const Login = () => {
  const location = useLocation();
  const { user, loading } = useAuth();
  const from =
    (location.state as { from?: { pathname: string } })?.from?.pathname ??
    "/home";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [sendingReset, setSendingReset] = useState(false);

  if (!loading && user) {
    return <Navigate to={from === "/" ? "/home" : from} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast({ title: "Sign in failed", description: error.message, variant: "destructive" });
        return;
      }
      // Don't navigate manually here — AuthContext's onAuthStateChange listener
      // updates `user` asynchronously, and navigating before it does races
      // ProtectedRoute into seeing user=null and bouncing straight back to
      // /login (looks like the sign-in button does nothing). The declarative
      // `if (!loading && user) return <Navigate .../>` above re-renders this
      // component once the auth context actually catches up, which is the
      // only safe place to redirect from.
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Please try again.";
      toast({ title: "Sign in failed", description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) {
      toast({ title: "Please enter your email", variant: "destructive" });
      return;
    }
    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
        return;
      }
      toast({
        title: "Reset email sent!",
        description: "Check your inbox for a password reset link.",
      });
      setShowForgot(false);
      setForgotEmail("");
    } catch (err) {
      toast({ title: "Error sending reset email", variant: "destructive" });
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      {/* Brand panel — hidden on small screens */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground md:flex md:w-[42%] lg:w-[38%]">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-primary/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-3">
          <img src={logo} alt="Speedmove" className="h-11 w-auto rounded-md bg-white/95 p-1.5" />
          <span className="text-lg font-bold tracking-tight text-white">Speedmove ERP</span>
        </div>

        <div className="relative space-y-8">
          <h2 className="max-w-sm text-3xl font-bold leading-tight text-white">
            Run Speedmove Logistics on one system.
          </h2>
          <ul className="space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-white/80">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} Speedmove Logistics</p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-sm space-y-7">
          {/* Logo shown here only when the brand panel is hidden (mobile) */}
          <div className="flex flex-col items-center gap-3 text-center md:hidden">
            <img src={logo} alt="Speedmove" className="h-12 w-auto rounded-md border bg-white p-1.5" />
          </div>

          <div className="space-y-1.5 text-center md:text-left">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Sign in</h1>
            <p className="text-sm text-muted-foreground">Welcome back to Speedmove ERP.</p>
          </div>

          {!showForgot ? (
            // ── Login Form ──────────────────────────────────────
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    onClick={() => setShowForgot(true)}
                    className="text-xs text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Signing in…" : "Sign in"}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                Don't have an account?{" "}
                <Link to="/signup" className="font-medium text-primary hover:underline">
                  Sign up
                </Link>
              </p>
            </form>
          ) : (
            // ── Forgot Password Form ────────────────────────────
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-foreground">Reset your password</h2>
                <p className="text-sm text-muted-foreground">
                  Enter your email and we'll send you a reset link.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="forgot-email">Email</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>

              <Button type="submit" className="w-full" disabled={sendingReset}>
                {sendingReset ? "Sending…" : "Send reset link"}
              </Button>

              <button
                type="button"
                onClick={() => setShowForgot(false)}
                className="w-full text-center text-sm text-muted-foreground hover:underline"
              >
                ← Back to sign in
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
