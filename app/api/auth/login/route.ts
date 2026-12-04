import { NextResponse } from "next/server";
import { verifyLogin } from "@/lib/demo-users";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { email?: unknown; password?: unknown; rememberMe?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request.", code: "bad-request" }, { status: 400 });
  }
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Invalid email.", code: "invalid-email" }, { status: 400 });
  }
  const profile = verifyLogin(email, password);
  if (!profile) {
    return NextResponse.json({ error: "Invalid email or password.", code: "invalid-credential" }, { status: 401 });
  }
  if (!profile.active) {
    return NextResponse.json({ error: "Account disabled.", code: "user-disabled" }, { status: 403 });
  }
  const maxAge = body.rememberMe === false ? 60 * 60 * 12 : 60 * 60 * 24 * 7;
  const jwt = await signSessionToken(profile, maxAge);
  const res = NextResponse.json({ ok: true, profile });
  res.cookies.set(SESSION_COOKIE_NAME, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
  return res;
}
