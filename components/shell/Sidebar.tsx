"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  GraduationCap,
  Wallet,
  Building2,
  Backpack,
  ShieldCheck,
  HandCoins,
  ArrowLeftRight,
  Award,
  MessageSquareWarning,
  DoorOpen,
  TrendingDown,
  ClipboardList,
  UserCheck,
  CalendarCheck,
  BookOpenCheck,
  BadgeCheck,
  Users,
  Ticket,
  Receipt,
  BarChart3,
  Loader2,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from "lucide-react";
import { useUserAccess } from "@/components/AuthGuard";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { canAccessDashboard } from "@/lib/access";
import { SIDEBAR_COLLAPSED_STORAGE_KEY } from "@/lib/themes";

const SIDEBAR_SYNC_EVENT = "mmt-sidebar-sync";

/* Shared sidebar for EVERY inner dashboard — strictly authorized live NSE dashboards only. */

export const NAV = [
  {
    section: "Overview",
    items: [{ href: "/", label: "Central Hub", icon: LayoutDashboard }],
  },
  {
    section: "Head Office",
    items: [
      { href: "/one-pager", label: "NSE One-Pager", icon: Building2 },
      { href: "/dashboards/bi-usage", label: "BI Data Driven", icon: BarChart3 },
    ],
  },
  {
    section: "Student",
    items: [
      { href: "/dashboards/admissions", label: "Admissions", icon: GraduationCap },
      { href: "/dashboards/student-strength", label: "Student Strength", icon: Users },
      { href: "/dashboards/daily-registration", label: "Daily Registration", icon: ClipboardList },
      { href: "/dashboards/student-presence", label: "Presence & Inactivity", icon: UserCheck },
      { href: "/footfall", label: "Footfall Analysis", icon: DoorOpen },
      { href: "/transfer-in-out", label: "Transfer In & Out", icon: ArrowLeftRight },
      { href: "/passed-students", label: "Passed Students", icon: Award },
      { href: "/parent-concern", label: "Parent Concern", icon: MessageSquareWarning },
    ],
  },
  {
    section: "Employee",
    items: [
      { href: "/dashboards/children-benefit", label: "Children Benefit", icon: Backpack },
      { href: "/employee-salary", label: "Employee Salary", icon: Wallet },
      { href: "/dashboards/employee-attendance", label: "Employee Attendance", icon: CalendarCheck },
      { href: "/dashboards/employee-qualification", label: "Employee Qualification", icon: BookOpenCheck },
      { href: "/dashboards/employee-certification", label: "Employee Certification", icon: BadgeCheck },
      { href: "/dashboards/service-hub", label: "Service Hub Tickets", icon: Ticket },
    ],
  },
  {
    section: "Finance",
    items: [
      { href: "/recovery", label: "NSE Recovery", icon: HandCoins },
      { href: "/turnover", label: "NSE Turnover", icon: TrendingDown },
      { href: "/dashboards/open-invoices", label: "Open Invoices", icon: Receipt },
    ],
  },
];

export default function Sidebar({ active }: { active: string }) {
  const pathname = usePathname();
  const { profile } = useUserAccess();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const visibleNav = NAV.map((group) => {
    if (group.section === "Overview") return group;
    const items = group.items.filter((item) => {
      if (!profile) return true;
      if (profile.role === "admin") return true;
      return canAccessDashboard(profile, item.href);
    });
    return { ...group, items };
  }).filter((group) => group.items.length > 0);

  if (profile?.role === "admin") {
    visibleNav.push({
      section: "Administration",
      items: [{ href: "/admin", label: "Admin Settings", icon: Settings }],
    });
  }

  useEffect(() => {
    setPendingHref(null);
    setDrawerOpen(false);
  }, [pathname, active]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const syncFromStorage = useCallback(() => {
    if (typeof window === "undefined") return;
    let saved = false;
    try {
      saved = localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "1";
    } catch {
      saved = false;
    }
    document.documentElement.dataset.sidebar = saved ? "collapsed" : "expanded";
    setCollapsed(saved);
  }, []);

  useEffect(() => {
    syncFromStorage();
    window.addEventListener(SIDEBAR_SYNC_EVENT, syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener(SIDEBAR_SYNC_EVENT, syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, [syncFromStorage]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.documentElement.dataset.sidebar = next ? "collapsed" : "expanded";
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent(SIDEBAR_SYNC_EVENT));
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    setTimeout(() => window.dispatchEvent(new Event("resize")), 130);
    setTimeout(() => window.dispatchEvent(new Event("resize")), 260);
  };

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (
      href === active ||
      href === pathname ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      setDrawerOpen(false);
      return;
    }
    setPendingHref(href);
  };

  return (
    <>
      {/* Mobile / tablet top header bar (< 1024px) */}
      <header className="mobile-bar">
        <div className="mobile-bar-left">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
          >
            <Menu size={19} strokeWidth={2.2} />
          </button>
          <Link href="/" className="mobile-brand" aria-label="NSE BI Central Hub">
            <span className="mobile-brand-mark">
              <img src="/brand-favicon.png" alt="" width={22} height={22} />
            </span>
            <span>NSE BI</span>
          </Link>
        </div>
        <ThemeToggle />
      </header>

      <div
        className={`sidebar-backdrop ${drawerOpen ? "show" : ""}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`sidebar ${collapsed ? "is-collapsed" : ""} ${drawerOpen ? "drawer-open" : ""}`}
        aria-label="Dashboard navigation"
      >
        {pendingHref && (
          <div
            className="nx-route-progress"
            role="progressbar"
            aria-label="Loading dashboard"
          />
        )}

        <div className="sidebar-brand-row">
          <Link
            href="/"
            onClick={(e) => handleLinkClick(e, "/")}
            className="brand"
            title="Northstar Education — Business Intelligence Hub"
          >
            <div className="brand-mark">
              <img
                src="/brand-favicon.png"
                alt="Northstar Education Official Emblem"
                width={32}
                height={32}
              />
            </div>
            <div className="brand-copy">
              <div className="brand-name">NSE BI</div>
              <div className="brand-sub">Northstar Education</div>
            </div>
          </Link>

          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar for full-screen view"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar (Full-screen view)"}
          >
            {collapsed ? (
              <PanelLeftOpen size={16} strokeWidth={2.2} />
            ) : (
              <PanelLeftClose size={16} strokeWidth={2.2} />
            )}
          </button>

          <button
            type="button"
            className="drawer-close-btn"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={17} strokeWidth={2.2} />
          </button>
        </div>

        <nav className="nav" aria-label="Dashboards">
          {visibleNav.map((group) => (
            <div key={group.section} style={{ display: "contents" }}>
              <div className="nav-label">{group.section}</div>
              {group.items.map(({ href, label, icon: Icon }) => {
                const isCurrent = active === href;
                const isPending = pendingHref === href && !isCurrent;
                return (
                  <Link
                    key={href}
                    href={href}
                    prefetch={href === "/" ? undefined : false}
                    onClick={(e) => handleLinkClick(e, href)}
                    className={`nav-item ${isCurrent ? "active" : ""} ${isPending ? "is-loading" : ""}`}
                    aria-current={isCurrent ? "page" : undefined}
                    aria-busy={isPending}
                    title={label}
                  >
                    {isPending ? (
                      <Loader2 size={18} strokeWidth={2.2} className="nx-spin" />
                    ) : (
                      <Icon size={18} strokeWidth={2} />
                    )}
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot" title="NSE Official BI — Sample data">
          <div className="sidebar-foot-top">
            <strong className="sidebar-foot-brand">
              <ShieldCheck size={14} style={{ verticalAlign: "-2px" }} /> NSE Official BI
            </strong>
            <span className="sidebar-foot-icon" aria-hidden="true">
              <ShieldCheck size={16} />
            </span>
          </div>
          <div className="sidebar-foot-note">
            Sample data · demo build.
          </div>
        </div>
      </aside>
    </>
  );
}
