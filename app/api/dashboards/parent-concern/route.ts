import { NextResponse } from "next/server";
import { getParentConcernDashboardData } from "@/lib/data/parent-concern/service";
import { requireDashboardApiAccess } from "@/lib/server-auth";

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/parent-concern");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);

  const data = await getParentConcernDashboardData({
    regionCode: searchParams.get("regionCode") || undefined,
    clusterName: searchParams.get("clusterName") || undefined,
    provinceName: searchParams.get("provinceName") || undefined,
    startDate: searchParams.get("startDate") || undefined,
    endDate: searchParams.get("endDate") || undefined,
    campusCityName: searchParams.get("campusCityName") || undefined,
    campusName: searchParams.get("campusName") || undefined,
    feedbackName: searchParams.get("feedbackName") || undefined,
    riskStatus: searchParams.get("riskStatus") || undefined,
  });

  return NextResponse.json(data);
}

