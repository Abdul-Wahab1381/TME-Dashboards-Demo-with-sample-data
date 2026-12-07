import "server-only";
import { NextResponse } from "next/server";
import { canAccessDashboard, type UserAccessProfile } from "@/lib/access";
import { getUser } from "@/lib/demo-users";

type Ok = { ok: true; profile: UserAccessProfile };
type Fail = { ok: false; response: NextResponse };

/** There is no login: every request runs as the demo admin. */
export async function verifyRequestUser(_req: Request): Promise<Ok | Fail> {
  const profile = getUser("u-admin");
  if (!profile) {
    return { ok: false, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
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
