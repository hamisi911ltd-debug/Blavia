import { NavLink } from "react-router-dom";
import { House, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { getBusinessType } from "@/lib/businessTypes";
import { NAV_REGISTRY } from "@/lib/navRegistry";

// Mobile-only (md:hidden) fixed bottom tab bar — the desktop sidebar is
// hidden below md, so this plus the "More" sheet (reuses the existing
// SideNav drawer via onMore) is the only navigation surface on phones.
// Shows Home + the business type's first three enabled modules (in
// navRegistry order, which is roughly priority order), so a Restaurant
// doesn't get a "Quotes" tab it can never use.
interface MobileBottomNavProps {
  onMore: () => void;
}

export const MobileBottomNav = ({ onMore }: MobileBottomNavProps) => {
  const { business } = useAuth();
  const businessType = getBusinessType(business?.business_type);
  const tabs = NAV_REGISTRY
    .filter((item) => businessType.modules.includes(item.module) && item.group !== "other")
    .slice(0, 3)
    .map((item) => ({ to: item.to, label: item.label(businessType.terms), icon: item.icon }));

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-14 items-stretch border-t border-border bg-background/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Primary"
    >
      <NavLink
        to="/home"
        end
        className={({ isActive }) =>
          cn(
            "flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
            isActive ? "text-primary" : "text-muted-foreground"
          )
        }
      >
        {({ isActive }) => (
          <>
            <House className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.5 : 2} />
            <span className="truncate">Home</span>
          </>
        )}
      </NavLink>
      {tabs.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            cn(
              "flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
              isActive ? "text-primary" : "text-muted-foreground"
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.5 : 2} />
              <span className="truncate">{label}</span>
            </>
          )}
        </NavLink>
      ))}
      <button
        type="button"
        onClick={onMore}
        className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-muted-foreground transition-colors active:text-primary"
      >
        <Menu className="h-[18px] w-[18px]" strokeWidth={2} />
        <span className="truncate">More</span>
      </button>
    </nav>
  );
};
