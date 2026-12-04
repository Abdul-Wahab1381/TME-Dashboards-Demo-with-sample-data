import { DASHBOARDS, GROUPS } from "@/lib/hub";

export const SUPER_ADMIN_EMAIL = "admin@demo.edu";

export type UserRole = "admin" | "user";

export interface DashboardRegistryEntry {
  id: string;
  label: string;
  href: string;
  category: string;
}

export interface UserAccessProfile {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  allowedDashboards: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export const ALL_DASHBOARDS: DashboardRegistryEntry[] = GROUPS.flatMap((group) =>
  group.items
    .filter((d): d is typeof d & { href: string } => Boolean(d.href))
    .map((d) => ({
      id: d.href.replace(/^\/dashboards\//, "").replace(/^\//, ""),
      label: d.name,
      href: d.href,
      category: group.name,
    })),
);

export const ALL_DASHBOARD_HREFS: string[] = DASHBOARDS.map((d) => d.href).filter(
  (href): href is string => Boolean(href),
);

export const ALL_DASHBOARD_SET = new Set<string>(ALL_DASHBOARD_HREFS);

export function normalizeEmail(email?: string | null): string {
  return (email ?? "").trim().toLowerCase();
}

export function isSuperAdminEmail(email?: string | null): boolean {
  return normalizeEmail(email) === SUPER_ADMIN_EMAIL;
}

export function sanitizeAllowedDashboards(
  role: UserRole,
  dashboards?: unknown,
): string[] {
  if (role === "admin") return ["*"];
  if (!Array.isArray(dashboards)) return [];
  const unique = new Set<string>();
  for (const item of dashboards) {
    if (typeof item === "string" && ALL_DASHBOARD_SET.has(item.trim())) {
      unique.add(item.trim());
    }
  }
  return Array.from(unique);
}

export function isDashboardRoute(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return ALL_DASHBOARD_SET.has(clean);
}

export function canAccessDashboard(
  profile: UserAccessProfile | null | undefined,
  route: string,
): boolean {
  if (!profile || !profile.active) return false;
  if (profile.role === "admin") return true;
  if (profile.allowedDashboards.includes("*")) return true;
  const clean = route.replace(/\/+$/, "") || "/";
  return profile.allowedDashboards.includes(clean);
}

