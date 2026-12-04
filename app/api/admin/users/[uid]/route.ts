import { NextResponse } from "next/server";
import { deleteUser, getUser, updateUser } from "@/lib/demo-users";
import { requireAdminUser } from "@/lib/server-auth";
import { isSuperAdminEmail, type UserRole } from "@/lib/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, context: { params: Promise<{ uid: string }> }) {
  const adminCheck = await requireAdminUser(req);
  if (!adminCheck.ok) return adminCheck.response;

  const { uid } = await context.params;
  const existing = uid ? getUser(uid) : null;
  if (!existing) return NextResponse.json({ error: "User not found." }, { status: 404 });

  let body: { name?: unknown; role?: unknown; allowedDashboards?: unknown; active?: unknown; password?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (isSuperAdminEmail(existing.email)) {
    if (body.role !== undefined && body.role !== "admin") {
      return NextResponse.json({ error: "Cannot change or demote the Super Admin role." }, { status: 403 });
    }
    if (body.active === false) {
      return NextResponse.json({ error: "Cannot disable the Super Admin account." }, { status: 403 });
    }
  }

  let password: string | undefined;
  if (typeof body.password === "string" && body.password.length > 0) {
    if (body.password.length < 6) {
      return NextResponse.json({ error: "New password must be at least 6 characters long." }, { status: 400 });
    }
    password = body.password;
  }

  const user = updateUser(uid, {
    name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : undefined,
    role: body.role === "admin" || body.role === "user" ? (body.role as UserRole) : undefined,
    allowedDashboards: body.allowedDashboards,
    active: typeof body.active === "boolean" ? body.active : undefined,
    password,
  });
  return NextResponse.json({ user });
}

export async function DELETE(req: Request, context: { params: Promise<{ uid: string }> }) {
  const adminCheck = await requireAdminUser(req);
  if (!adminCheck.ok) return adminCheck.response;

  const { uid } = await context.params;
  const existing = uid ? getUser(uid) : null;
  if (!existing) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (isSuperAdminEmail(existing.email)) {
    return NextResponse.json({ error: "Cannot delete the Super Admin account." }, { status: 403 });
  }
  deleteUser(uid);
  return NextResponse.json({ deleted: true, uid });
}
