import { NextResponse } from "next/server";
import { getPassedStudentsDashboardData } from "@/lib/data/passed-students/service";
import { requireDashboardApiAccess } from "@/lib/server-auth";

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/passed-students");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);

  const data = await getPassedStudentsDashboardData({
    brand: searchParams.get("brand") || undefined,
    tierName: searchParams.get("tierName") || undefined,
    region: searchParams.get("region") || undefined,
    cluster: searchParams.get("cluster") || undefined,
    startDate: searchParams.get("startDate") || undefined,
    endDate: searchParams.get("endDate") || undefined,
    cityName: searchParams.get("cityName") || undefined,
    province: searchParams.get("province") || undefined,
    campusName: searchParams.get("campusName") || undefined,
    className: searchParams.get("className") || undefined,
    studentName: searchParams.get("studentName") || undefined,
  });

  return NextResponse.json(data);
}

