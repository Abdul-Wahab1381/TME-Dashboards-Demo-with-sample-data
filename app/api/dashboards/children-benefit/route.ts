import { NextResponse } from "next/server";
import { getChildrenBenefitView } from "@/lib/data/children-benefit";
import { requireDashboardApiAccess } from "@/lib/server-auth";

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/dashboards/children-benefit");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);

  const data = await getChildrenBenefitView({
    region: searchParams.get("region") || undefined,
    brand: searchParams.get("brand") || undefined,
    branch: searchParams.get("branch") || undefined,
    discount: searchParams.get("discount") || undefined,
    status: searchParams.get("status") || undefined,
  });

  return NextResponse.json(data);
}

