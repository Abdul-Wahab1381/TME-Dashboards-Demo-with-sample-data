import { NextResponse } from "next/server";
import { createUser, listUsers } from "@/lib/demo-users";
import { requireAdminUser } from "@/lib/server-auth";
import { isSuperAdminEmail, normalizeEmail, type UserRole } from "@/lib/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminCheck = await requireAdminUser(req);
  if (!adminCheck.ok) return adminCheck.response;

  const users = listUsers().sort((a, b) => {
    if (isSuperAdminEmail(a.email)) return -1;
    if (isSuperAdminEmail(b.email)) return 1;
    if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const adminCheck = await requireAdminUser(req);
  if (!adminCheck.ok) return adminCheck.response;

  let body: { name?: unknown; email?: unknown; password?: unknown; role?: unknown; allowedDashboards?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = normalizeEmail(typeof body.email === "string" ? body.email : "");
  const password = typeof body.password === "string" ? body.password : "";
  const role: UserRole = body.role === "admin" ? "admin" : "user";

  if (name.length < 2) {
    return NextResponse.json({ error: "Full name is required (at least 2 characters)." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "A valid work email address is required." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "Password must be at least 6 characters long." }, { status: 400 });
  }

  const created = createUser({ name, email, password, role, allowedDashboards: body.allowedDashboards });
  if (created === "exists") {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }
  return NextResponse.json({ user: created }, { status: 201 });
}
