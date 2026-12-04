import { NextResponse } from "next/server";
import { getTurnoverDashboardData } from "@/lib/data/turnover/service";
import { requireDashboardApiAccess } from "@/lib/server-auth";

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/turnover");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);

  const data = await getTurnoverDashboardData({
    brandName: searchParams.get("brandName") || undefined,
    campusName: searchParams.get("campusName") || undefined,
    provinceName: searchParams.get("provinceName") || undefined,
    campusCityName: searchParams.get("campusCityName") || undefined,
    department: searchParams.get("department") || undefined,
    designation: searchParams.get("designation") || undefined,
    employmentType: searchParams.get("employmentType") || undefined,
    regionCode: searchParams.get("regionCode") || undefined,
  });

  return NextResponse.json(data);
}

