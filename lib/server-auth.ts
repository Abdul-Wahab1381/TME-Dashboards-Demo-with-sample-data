import "server-only";
import { NextResponse } from "next/server";
import { canAccessDashboard, type UserAccessProfile } from "@/lib/access";
import { getUser } from "@/lib/demo-users";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

type Ok = { ok: true; profile: UserAccessProfile };
type Fail = { ok: false; response: NextResponse };

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** Reads the signed session cookie and returns the user's current profile. */
export async function verifyRequestUser(req: Request): Promise<Ok | Fail> {
  const session = await verifySessionToken(readCookie(req, SESSION_COOKIE_NAME));
  if (!session) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const now = new Date().toISOString();
  // Prefer the live profile (so disabling a user takes effect); fall back to the session copy.
  const profile: UserAccessProfile = getUser(session.uid) ?? {
    uid: session.uid,
    email: session.email,
    name: session.name,
    role: session.role,
    allowedDashboards: session.allowedDashboards,
    active: session.active,
    createdAt: now,
    updatedAt: now,
  };
  return { ok: true, profile };
}

export async function requireAdminUser(req: Request): Promise<Ok | Fail> {
  const r = await verifyRequestUser(req);
  if (!r.ok) return r;
  if (!r.profile.active) {
    return { ok: false, response: NextResponse.json({ error: "Account disabled. Contact your administrator." }, { status: 403 }) };
  }
  if (r.profile.role !== "admin") {
    return { ok: false, response: NextResponse.json({ error: "Forbidden: Admin privileges required." }, { status: 403 }) };
  }
  return r;
}

export async function requireDashboardApiAccess(req: Request, dashboardHref: string): Promise<NextResponse | null> {
  const r = await verifyRequestUser(req);
  if (!r.ok) return r.response;
  if (!r.profile.active) {
    return NextResponse.json({ error: "Account disabled. Contact your administrator." }, { status: 403 });
  }
  if (!canAccessDashboard(r.profile, dashboardHref)) {
    return NextResponse.json({ error: "Forbidden: You do not have access to this dashboard." }, { status: 403 });
  }
  return null;
}
