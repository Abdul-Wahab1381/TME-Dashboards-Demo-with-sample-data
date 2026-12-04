"use client";

import DataTable, { type Column } from "@/components/ui/DataTable";
import type { ChildrenBenefitView } from "@/lib/data/children-benefit/types";
import { decodeHtmlEntities } from "@/lib/format";

type BranchRow = ChildrenBenefitView["branchesTop"][number];
type EmpRow = ChildrenBenefitView["topEmployees"][number];
type DetailRow = ChildrenBenefitView["rows"][number];

const statusPill = (s: string) => (
  <span className={`pill ${s === "Active" ? "good" : s === "SOS" ? "warn" : "bad"}`}>{s}</span>
);

export function BranchTable({ rows }: { rows: BranchRow[] }) {
  const cols: Column<BranchRow>[] = [
    { key: "branch", label: "Branch", render: (r) => <><b>{decodeHtmlEntities(r.branch)}</b>{r.region && r.region.trim().toLowerCase() !== r.branch.trim().toLowerCase() ? <span style={{ color: "var(--muted)" }}> · {decodeHtmlEntities(r.region)}</span> : null}</> },
    { key: "active", label: "Active", align: "r" },
    { key: "sos", label: "SOS", align: "r" },
    { key: "suspended", label: "Susp.", align: "r" },
    { key: "total", label: "Total", align: "r", render: (r) => <b>{r.total}</b> },
  ];
  return <DataTable columns={cols} rows={rows} pageSize={8} searchPlaceholder="Search branch or region..." />;
}

export function TopEmployeesTable({ rows }: { rows: EmpRow[] }) {
  const cols: Column<EmpRow>[] = [
    { key: "empName", label: "Employee", render: (r) => <b>{decodeHtmlEntities(r.empName)}</b> },
    { key: "empId", label: "Emp ID" },
    { key: "department", label: "Department" },
    { key: "children", label: "Children", align: "r", render: (r) => <b>{r.children}</b> },
  ];
  return <DataTable columns={cols} rows={rows} pageSize={10} searchPlaceholder="Search employee, ID, or department..." />;
}

export function DetailTable({ rows, total }: { rows: DetailRow[]; total: number }) {
  const cols: Column<DetailRow>[] = [
    { key: "childRef", label: "Child ref" },
    { key: "empId", label: "Emp ID" },
    { key: "empName", label: "Employee", render: (r) => <b>{decodeHtmlEntities(r.empName)}</b> },
    { key: "department", label: "Department" },
    { key: "branch", label: "Branch" },
    { key: "brand", label: "Brand" },
    { key: "tier", label: "Tier" },
    { key: "discount", label: "Discount", align: "r", render: (r) => `${r.discount}%` },
    { key: "status", label: "Status", render: (r) => statusPill(r.status) },
  ];
  return <DataTable columns={cols} rows={rows} pageSize={10} searchPlaceholder="Search child ref, employee, branch, or status..." totalNote={`Showing first ${rows.length} of ${total.toLocaleString("en-US")} records`} />;
}
