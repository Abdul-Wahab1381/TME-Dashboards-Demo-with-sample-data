import { NextResponse } from "next/server";
import { getRecoveryDashboardData } from "@/lib/data/recovery/service";
import type { InvoiceStatus } from "@/lib/data/recovery/types";
import { requireDashboardApiAccess } from "@/lib/server-auth";

export async function GET(request: Request) {
  const denied = await requireDashboardApiAccess(request, "/recovery");
  if (denied) return denied;

  const { searchParams } = new URL(request.url);

  const data = await getRecoveryDashboardData({
    campus: searchParams.get("campus") || undefined,
    className: searchParams.get("className") || undefined,
    subsidiary: searchParams.get("subsidiary") || undefined,
    period: searchParams.get("period") || undefined,
    studentName: searchParams.get("studentName") || undefined,
    applyingTransaction: searchParams.get("applyingTransaction") || undefined,
    status: (searchParams.get("status") as InvoiceStatus) || undefined,
    item: searchParams.get("item") || undefined,
  });

  return NextResponse.json(data);
}

