import { NextResponse } from "next/server";
import { getOnePagerDashboardData } from "@/lib/data/one-pager/service";
import type { DatePreset } from "@/lib/data/one-pager/types";
import { requireDashboardApiAccess } from "@/lib/server-auth";

// One-Pager runs several sample data queries on a cold cache; allow time for them.
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/one-pager");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate") || undefined;
  const endDate = searchParams.get("endDate") || undefined;
  const preset = (searchParams.get("preset") as DatePreset) || undefined;
  const includeTodayParam = searchParams.get("includeToday");
  const includeToday =
    includeTodayParam === null ? true : includeTodayParam !== "false";

  try {
    const data = await getOnePagerDashboardData({
      startDate,
      endDate,
      preset,
      includeToday,
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error("[one-pager] request failed:", error);
    return NextResponse.json(
      { error: "Unable to load One-Pager data right now. Please try again shortly." },
      { status: 503 },
    );
  }
}
