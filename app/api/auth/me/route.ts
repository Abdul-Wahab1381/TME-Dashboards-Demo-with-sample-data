import { NextResponse } from "next/server";
import { verifyRequestUser } from "@/lib/server-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const result = await verifyRequestUser(req);
  if (!result.ok) return result.response;
  return NextResponse.json({ profile: result.profile });
}
