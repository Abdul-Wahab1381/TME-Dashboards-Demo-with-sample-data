import { NextResponse } from "next/server";
import { getEmployeeSalaryDashboardData } from "@/lib/data/employee-salary/service";
import type { EmployeeType } from "@/lib/data/employee-salary/types";
import { requireDashboardApiAccess } from "@/lib/server-auth";

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/employee-salary");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);

  const data = await getEmployeeSalaryDashboardData({
    department: searchParams.get("department") || undefined,
    campusName: searchParams.get("campusName") || undefined,
    regionCode: searchParams.get("regionCode") || undefined,
    employeeType:
      (searchParams.get("employeeType") as EmployeeType) || undefined,
    employeeName: searchParams.get("employeeName") || undefined,
    payMonth: searchParams.get("payMonth") || undefined,
  });

  return NextResponse.json(data);
}

