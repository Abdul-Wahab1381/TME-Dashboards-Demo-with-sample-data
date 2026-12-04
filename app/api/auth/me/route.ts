import { NextResponse } from "next/server";
import { verifyRequestUser } from "@/lib/server-auth";
import { SESSION_COOKIE_NAME } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const result = await verifyRequestUser(req);
  if (!result.ok) return result.response;
  const res = NextResponse.json({ profile: result.profile });
  if (!result.profile.active) {
    res.cookies.set(SESSION_COOKIE_NAME, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  }
  return res;
}
