import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSplash } from "@/components/LoadingSplash";

export const ProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const { user, loading, profileLoading, business } = useAuth();
  const location = useLocation();
  const [timedOut, setTimedOut] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (loading || profileLoading) {
      timer.current = setTimeout(() => {
        console.log("ProtectedRoute timeout - forcing render");
        setTimedOut(true);
      }, 3000);
    } else {
      if (timer.current) clearTimeout(timer.current);
      setTimedOut(false);
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [loading, profileLoading]);

  const isReady = timedOut || (!loading && !profileLoading);

  if (!isReady) {
    return <LoadingSplash />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // onboarding_completed is only ever flipped true at the end of the
  // Onboarding wizard, so it's a reliable "never finished onboarding"
  // signal regardless of which fields a given business type leaves blank.
  const needsOnboarding = business && !business.onboarding_completed;
  if (needsOnboarding && location.pathname !== "/onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  return children;
};