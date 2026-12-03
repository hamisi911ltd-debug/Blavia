import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  House, Wallet, Users, FileBarChart2,
  PieChart, Settings, LogOut, ArrowUpRight, ChevronsUpDown,
  Landmark, FileText, X, Receipt, CreditCard,
  Calculator, ChevronDown, FolderOpen, Boxes, LineChart, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/components/ui/use-toast";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Served from public/branding/ (not an ES import) so Settings can repoint
// companies.logo_url at a different file later without a rebuild.
const logo = "/branding/speedmove-logo.png";

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean };
type NavGroup = { group: string; label: string; icon: LucideIcon; children: NavItem[] };
type NavEntry = NavItem | NavGroup;

const isGroup = (entry: NavEntry): entry is NavGroup => "group" in entry;

// Speedmove ERP nav. Payroll, M-Pesa Setup, Tax Center, and the old
// Invoices/Receivables/Payables links are intentionally left out — this is
// now a freight-forwarding ERP/accounting app, not a payroll/M-Pesa app. Those
// pages still exist as files (src/pages/Payroll.tsx, MpesaSettings.tsx,
// Tax.tsx, Invoices.tsx, Receivables.tsx, Payables.tsx) and their routes
// still work if visited directly — they're just unlinked from navigation.
// Everything is grouped into disclosures so the whole nav fits one viewport
// without an inner scrollbar; Settings/Company & FX Rates live in the
// account menu at the bottom instead of taking a top-level row.
const links: NavEntry[] = [
  { to: "/home", label: "Dashboard", icon: House, end: true },
  {
    group: "sales",
    label: "Sales",
    icon: Calculator,
    children: [
      { to: "/customers", label: "Customers", icon: Users },
      { to: "/quotes", label: "Sales Quotes", icon: FileText },
      { to: "/invoices/erp", label: "Sales Invoices", icon: FileText },
      { to: "/receipts", label: "Receipts", icon: Receipt },
    ],
  },
  {
    group: "operations",
    label: "Operations",
    icon: Boxes,
    children: [
      { to: "/documents", label: "Documents", icon: FolderOpen },
      { to: "/accounts", label: "Bank & Cash Accounts", icon: Landmark },
      { to: "/payments", label: "Payments", icon: CreditCard },
    ],
  },
  {
    group: "insights",
    label: "Insights",
    icon: LineChart,
    children: [
      { to: "/reports", label: "Reports", icon: FileBarChart2 },
      { to: "/analytics", label: "Analytics", icon: PieChart },
    ],
  },
];

const storageKey = (group: string) => `speedmove.sidenav.${group}`;

const readStoredOpen = (group: string) => {
  try {
    return localStorage.getItem(storageKey(group)) === "true";
  } catch {
    return false;
  }
};

const writeStoredOpen = (group: string, value: boolean) => {
  try {
    localStorage.setItem(storageKey(group), String(value));
  } catch {
    /* storage unavailable — state simply won't persist */
  }
};

interface SideNavProps {
  open?: boolean;
  onClose?: () => void;
}

export const SideNav = ({ open = false, onClose }: SideNavProps) => {
  const { user, profile, business, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      links.filter(isGroup).map((g) => [g.group, readStoredOpen(g.group)])
    )
  );

  // Auto-expand a group whenever the active route lives inside it
  useEffect(() => {
    const active = links
      .filter(isGroup)
      .filter((g) => g.children.some((c) => pathname === c.to || pathname.startsWith(`${c.to}/`)));
    if (active.length === 0) return;
    setOpenGroups((prev) => {
      const next = { ...prev };
      active.forEach((g) => { next[g.group] = true; });
      return next;
    });
  }, [pathname]);

  const toggleGroup = (group: string) => {
    setOpenGroups((prev) => {
      const value = !prev[group];
      writeStoredOpen(group, value);
      return { ...prev, [group]: value };
    });
  };

  const handleLogout = async () => {
    await signOut();
    toast({ title: "Signed out" });
    navigate("/login", { replace: true });
  };

  const handleNavClick = () => { onClose?.(); };

  const fullName = profile?.full_name ?? (user?.user_metadata?.full_name as string | undefined);
  const businessName = business?.business_name ?? profile?.company_name ?? (user?.user_metadata?.company_name as string | undefined);
  const initials =
    fullName?.split(" ").map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase()
    || (user?.email?.[0]?.toUpperCase() ?? "U");
  const displayName = businessName ?? fullName ?? user?.email ?? "User";

  const renderLink = ({ to, label, icon: Icon, end }: NavItem, nested = false) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      onClick={handleNavClick}
      className={({ isActive }) =>
        cn(
          "group flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          nested && "py-1.5 text-[13px]",
          isActive
            ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
            : "text-sidebar-foreground/90 hover:bg-sidebar-accent hover:text-white"
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className="flex items-center gap-3">
            <Icon className={cn("shrink-0", nested ? "h-3.5 w-3.5" : "h-4 w-4")} strokeWidth={2.25} />
            <span className="truncate">{label}</span>
          </span>
          {isActive && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-80" />}
        </>
      )}
    </NavLink>
  );

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={onClose} aria-hidden="true" />
      )}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[80vw] flex-col bg-sidebar text-sidebar-foreground transition-transform duration-300 ease-in-out",
        open ? "translate-x-0" : "-translate-x-full",
        "md:sticky md:top-0 md:z-30 md:flex md:h-screen md:w-60 md:max-w-none md:translate-x-0 md:shrink-0"
      )}>
        {/* Logo */}
        <div className="relative w-full shrink-0 flex items-center justify-center border-b border-sidebar-border/60 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
              <img
                src={logo}
                alt="Speedmove"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-bold leading-tight text-white">Speedmove</p>
              <p className="truncate text-[10.5px] font-medium uppercase tracking-wider text-sidebar-foreground/60">Logistics ERP</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav links */}
        <nav className="flex-1 space-y-0.5 px-3 py-4 overflow-y-auto">
          {links.map((entry) => {
            if (!isGroup(entry)) return renderLink(entry);

            const { group, label, icon: Icon, children } = entry;
            const expanded = openGroups[group] ?? false;
            const hasActiveChild = children.some(
              (c) => pathname === c.to || pathname.startsWith(`${c.to}/`)
            );

            return (
              <div key={group}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group)}
                  aria-expanded={expanded}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    hasActiveChild && !expanded
                      ? "bg-sidebar-accent text-white"
                      : "text-sidebar-foreground/90 hover:bg-sidebar-accent hover:text-white"
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" strokeWidth={2.25} />
                    {label}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 opacity-70 transition-transform duration-200",
                      expanded && "rotate-180"
                    )}
                  />
                </button>

                {expanded && (
                  <div className="ml-4 mt-1 space-y-1 border-l border-sidebar-border pl-2">
                    {children.map((child) => renderLink(child, true))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Account menu */}
        <div className="border-t border-sidebar-border p-3 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-sidebar-accent">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{displayName}</p>
                  <p className="truncate text-xs text-sidebar-foreground/60">{fullName ?? user?.email ?? "Member"}</p>
                </div>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-sidebar-foreground/50" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-60">
              <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
                {user?.email ?? "Signed in"}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => { handleNavClick(); navigate("/settings"); }}>
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { handleNavClick(); navigate("/settings/company"); }}>
                <Wallet className="mr-2 h-4 w-4" />
                Company & FX Rates
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>
    </>
  );
};