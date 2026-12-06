import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType, type ModuleKey } from "@/lib/businessTypes";
import { LoadingSplash } from "@/components/LoadingSplash";

// Gates a route behind the current business's enabled-modules list, so a
// business whose type doesn't include e.g. Payroll can't reach /payroll by
// typing the URL directly — SideNav/MobileBottomNav already hide the link,
// this is the matching server... well, client-side, but same-origin, check.
export const RequireModule = ({ module, children, fallback }: { module: ModuleKey; children: JSX.Element; fallback?: JSX.Element }) => {
  const { business, profileLoading } = useAuth();
  if (profileLoading && !business) return <LoadingSplash />;
  if (!business) return children;
  const type = getBusinessType(business.business_type);
  if (!type.modules.includes(module)) return fallback ?? <Navigate to="/home" replace />;
  return children;
};
