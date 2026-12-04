import { NextResponse } from "next/server";
import { getTransferInOutDashboardData } from "@/lib/data/transfer-in-out/service";
import { requireDashboardApiAccess } from "@/lib/server-auth";

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/transfer-in-out");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);

  const data = await getTransferInOutDashboardData({
    startDate: searchParams.get("startDate") || undefined,
    endDate: searchParams.get("endDate") || undefined,
    region: searchParams.get("region") || undefined,
    province: searchParams.get("province") || undefined,
    city: searchParams.get("city") || undefined,
    campus: searchParams.get("campus") || undefined,
  });

  return NextResponse.json(data);
}

