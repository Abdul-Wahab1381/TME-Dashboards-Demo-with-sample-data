import { NextResponse } from "next/server";
import { getFootfallDashboardData } from "@/lib/data/footfall/service";
import { requireDashboardApiAccess } from "@/lib/server-auth";

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/footfall");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);

  const data = await getFootfallDashboardData({
    province: searchParams.get("province") || undefined,
    city: searchParams.get("city") || undefined,
    campus: searchParams.get("campus") || undefined,
    visitType: searchParams.get("visitType") || undefined,
    startDate: searchParams.get("startDate") || undefined,
    endDate: searchParams.get("endDate") || undefined,
  });

  return NextResponse.json(data);
}

