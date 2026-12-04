import "server-only";
import {
  isSuperAdminEmail,
  normalizeEmail,
  sanitizeAllowedDashboards,
  type UserAccessProfile,
  type UserRole,
} from "@/lib/access";

/*
  Demo user store (in memory). Replace with a real database + hashed passwords before any real use.
  Users created from the Admin page live until the server restarts.
*/
type Rec = UserAccessProfile & { password: string };

const g = globalThis as unknown as { __demoUsers?: Map<string, Rec> };

function seed(): Map<string, Rec> {
  const now = new Date().toISOString();
  const mk = (r: Partial<Rec> & { uid: string; email: string; name: string; password: string }): Rec => ({
    role: "user",
    allowedDashboards: [],
    active: true,
    createdAt: now,
    updatedAt: now,
    ...r,
  });
  const rows: Rec[] = [
    mk({
      uid: "u-admin",
      email: "admin@demo.edu",
      name: "Demo Admin",
      role: "admin",
      allowedDashboards: ["*"],
      password: process.env.DEMO_ADMIN_PASSWORD || "Admin@123",
    }),
    mk({
      uid: "u-analyst",
      email: "analyst@demo.edu",
      name: "Sara Analyst",
      allowedDashboards: [
        "/dashboards/admissions",
        "/dashboards/student-strength",
        "/dashboards/open-invoices",
        "/one-pager",
        "/turnover",
      ],
      password: process.env.DEMO_USER_PASSWORD || "Demo@123",
    }),
    mk({
      uid: "u-viewer",
      email: "viewer@demo.edu",
      name: "Omar Viewer",
      allowedDashboards: ["/one-pager"],
      password: process.env.DEMO_USER_PASSWORD || "Demo@123",
    }),
  ];
  return new Map(rows.map((r) => [r.uid, r]));
}

function store(): Map<string, Rec> {
  return (g.__demoUsers ??= seed());
}

const strip = ({ password: _p, ...profile }: Rec): UserAccessProfile => profile;

export function listUsers(): UserAccessProfile[] {
  return [...store().values()].map(strip);
}

export function getUser(uid: string): UserAccessProfile | null {
  const r = store().get(uid);
  return r ? strip(r) : null;
}

export function findByEmail(email: string): Rec | null {
  const e = normalizeEmail(email);
  for (const r of store().values()) if (r.email === e) return r;
  return null;
}

export function verifyLogin(email: string, password: string): UserAccessProfile | null {
  const r = findByEmail(email);
  return r && r.password === password ? strip(r) : null;
}

export function createUser(input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  allowedDashboards: unknown;
}): UserAccessProfile | "exists" {
  const email = normalizeEmail(input.email);
  if (findByEmail(email)) return "exists";
  const now = new Date().toISOString();
  const rec: Rec = {
    uid: `u-${Math.random().toString(36).slice(2, 10)}`,
    email,
    name: input.name,
    role: input.role,
    allowedDashboards: sanitizeAllowedDashboards(input.role, input.allowedDashboards),
    active: true,
    createdAt: now,
    updatedAt: now,
    password: input.password,
  };
  store().set(rec.uid, rec);
  return strip(rec);
}

export function updateUser(
  uid: string,
  patch: { name?: string; role?: UserRole; allowedDashboards?: unknown; active?: boolean; password?: string },
): UserAccessProfile | null {
  const r = store().get(uid);
  if (!r) return null;
  const sa = isSuperAdminEmail(r.email);
  if (patch.name) r.name = patch.name;
  if (!sa && patch.role) r.role = patch.role;
  if (!sa && typeof patch.active === "boolean") r.active = patch.active;
  if (sa) {
    r.role = "admin";
    r.active = true;
  }
  r.allowedDashboards = sa
    ? ["*"]
    : sanitizeAllowedDashboards(r.role, patch.allowedDashboards ?? r.allowedDashboards);
  if (patch.password) r.password = patch.password;
  r.updatedAt = new Date().toISOString();
  return strip(r);
}

export function deleteUser(uid: string): boolean {
  return store().delete(uid);
}
