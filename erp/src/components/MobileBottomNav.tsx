import { NavLink } from "react-router-dom";
import { House, FileText, Users, FolderOpen, Menu } from "lucide-react";
import { cn } from "@/lib/utils";

// Mobile-only (md:hidden) fixed bottom tab bar — the desktop sidebar is
// hidden below md, so this plus the "More" sheet (reuses the existing
// SideNav drawer via onMore) is the only navigation surface on phones.
interface MobileBottomNavProps {
  onMore: () => void;
}

const tabs: { to: string; label: string; icon: typeof House; end?: boolean }[] = [
  { to: "/home", label: "Home", icon: House, end: true },
  { to: "/invoices/erp", label: "Invoices", icon: FileText },
  { to: "/customers", label: "Clients", icon: Users },
  { to: "/documents", label: "Files", icon: FolderOpen },
];

export const MobileBottomNav = ({ onMore }: MobileBottomNavProps) => {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-14 items-stretch border-t border-border bg-background/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Primary"
    >
      {tabs.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              "flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
              isActive ? "text-primary" : "text-muted-foreground"
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon className="h-4.5 w-4.5" strokeWidth={isActive ? 2.5 : 2} style={{ height: 18, width: 18 }} />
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
