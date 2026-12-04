import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { unstable_cache } from "next/cache";
import { countUnknown, known, notes, unknownNote } from "@/lib/unknown";
import type {
  BigQueryEmployeesChildRow,
  ChildRecord,
  ChildrenBenefitView,
  Discount,
  Filters,
  NameValue,
  Status,
} from "./types";

const TWELVE_HOURS = 60 * 60 * 12;
const DEFAULT_BQ_PROJECT = "sample";

/**
 * sample data SQL query (`Employees_Child`)
 */
export const EMPLOYEES_CHILD_QUERY = `
SELECT * FROM \`sample.HRMS.Employees_Child\` WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.HRMS.Employees_Child\`)
`;

function hasBigQueryCredentials(): boolean {
  return true; // sample data only
}

interface BigQueryClientLike {
  query(options: {
    query: string;
    params?: Record<string, unknown>;
  }): Promise<[Record<string, unknown>[]]>;
}

async function createBigQueryClient(): Promise<BigQueryClientLike> {
  return mockBigQuery;
}

function unwrapDateValue(
  val: string | { value?: string } | Date | null | undefined,
): string {
  if (!val) return "";
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === "object" && "value" in val && val.value) {
    return String(val.value).slice(0, 10);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return "";
}

function normalizeDiscount(
  raw: number | string | null | undefined,
): Discount {
  if (raw == null || raw === "") return 100;
  const cleaned = String(raw).replace(/%/g, "").trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 100;
  const pct = num > 0 && num <= 1 ? num * 100 : num;
  if (pct >= 75) return 100;
  if (pct >= 38) return 50;
  return 25;
}

function normalizeStatus(raw: string | null | undefined): Status {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return "Active";
  if (
    s.includes("sos") ||
    s.includes("struck") ||
    s.includes("left") ||
    s.includes("withdrawn")
  ) {
    return "SOS";
  }
  if (s.includes("suspend") || s.includes("inactive") || s.includes("hold")) {
    return "Suspended";
  }
  return "Active";
}

function parseEmpId(
  rawId: string | number | null | undefined,
  fallbackIndex: number,
): number {
  if (typeof rawId === "number" && Number.isFinite(rawId)) {
    return rawId;
  }
  const str = String(rawId ?? "").trim();
  if (!str) return 3000 + fallbackIndex;
  const digits = str.replace(/\D+/g, "");
  if (digits) {
    const parsed = Number(digits);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) || 3000 + fallbackIndex;
}

function normalizeEmployeesChildRows(
  rawRows: BigQueryEmployeesChildRow[],
): ChildRecord[] {
  return rawRows.map((row, idx) => {
    const empId = parseEmpId(
      row.EmployeeID ?? row.EmpID ?? row.Employee_ID ?? row.EmployeeCode,
      idx + 1,
    );
    const empName =
      String(
        row.EmployeeName ??
          row.EmpName ??
          row.Employee_Name ??
          row.ParentName ??
          `Staff #${empId}`,
      ).trim() || `Staff #${empId}`;
    const department =
      String(
        row.Department_Name ??
          row.Department ??
          row.DepartmentName ??
          row.EmpDepartment ??
          "Academics",
      ).trim() || "Academics";
    // global rule: a missing value shows as "Unknown", never a guessed default
    const region = known(row.RegionCode, row.Region);
    const province = known(row.Province_Name, row.ProvinceName, row.Province);
    const city = known(row.City_Name, row.CampusCityName, row.CityName, row.City);
    const cluster = known(row.Cluster_Name, row.ClusterName, row.Cluster);
    const branch = known(row.Branch_Name, row.CampusName, row.BranchName, row.Branch, row.Campus);
    const brand = known(row.Brand_name, row.BrandName, row.Brand);
    const rawTier = String(
      row.TierCode ?? row.TierName ?? row.Tier ?? "Not Applicable",
    ).trim();
    const tier = rawTier || "Not Applicable";

    const discount = normalizeDiscount(
      row.DiscountType ??
        row.Discount ??
        row.DiscountPercentage ??
        row.Discount_Percentage ??
        row.FeeDiscount ??
        row.WaiverPercentage,
    );
    const status = normalizeStatus(
      row.AdmissionStatus ??
        row.Status ??
        row.StudentStatus ??
        row.EnrollmentStatus ??
        row.ChildStatus,
    );

    const isoAdmission =
      unwrapDateValue(row.AdmissionDate) ||
      unwrapDateValue(row.AdmissionDateRaw) ||
      unwrapDateValue(row.Admission_Date);

    let admissionYear = 2025;
    let admissionMonth = 9;
    if (isoAdmission && /^\d{4}-\d{2}/.test(isoAdmission)) {
      admissionYear = Number(isoAdmission.slice(0, 4)) || 2025;
      admissionMonth =
        Math.max(1, Math.min(12, Number(isoAdmission.slice(5, 7)) || 9));
    } else if (row.AdmissionYear != null && Number(row.AdmissionYear) >= 2000) {
      admissionYear = Number(row.AdmissionYear);
    }

    return {
      childRef: `C-${String(idx + 1).padStart(4, "0")}`,
      empId,
      empName,
      department,
      region,
      province,
      city,
      cluster,
      branch,
      brand,
      tier,
      discount,
      status,
      admissionYear,
      admissionMonth,
    };
  });
}

async function loadFromBigQuery(): Promise<{
  rows: ChildRecord[];
  latestUploadLabel: string;
}> {
  const bq = await createBigQueryClient();
  const [rawRows] = await bq.query({ query: EMPLOYEES_CHILD_QUERY });
  const typed = (rawRows ?? []) as unknown as BigQueryEmployeesChildRow[];
  let maxUploadIso = "";
  for (const r of typed) {
    const u = unwrapDateValue(r.Uploaded_At);
    if (u && u > maxUploadIso) maxUploadIso = u;
  }
  const latestUploadLabel = maxUploadIso
    ? new Date(`${maxUploadIso}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
  return {
    rows: normalizeEmployeesChildRows(typed),
    latestUploadLabel,
  };
}

const loadRows = unstable_cache(
  async () => {
    if (!hasBigQueryCredentials()) {
      console.error("[children-benefit] Missing sample data credentials in environment.");
      return {
        mode: "bigquery" as const,
        rows: [] as ChildRecord[],
        dataUpdatedTill: "—",
        refreshedAt: new Date().toISOString(),
        error: "Unable to load live data: sample data credentials are not configured.",
      };
    }
    try {
      const { rows, latestUploadLabel } = await loadFromBigQuery();
      return {
        mode: "bigquery" as const,
        rows,
        dataUpdatedTill: latestUploadLabel,
        refreshedAt: new Date().toISOString(),
        error: undefined as string | undefined,
      };
    } catch (error) {
      console.error("[children-benefit] sample data query failed:", error);
      return {
        mode: "bigquery" as const,
        rows: [] as ChildRecord[],
        dataUpdatedTill: "—",
        refreshedAt: new Date().toISOString(),
        error: "Unable to load live data from sample data.",
      };
    }
  },
  ["children-benefit-rows-live-v6"],
  { revalidate: TWELVE_HOURS, tags: ["children-benefit"] },
);

/** The same table as it was about 30 days ago (only the columns the KPIs need), for "vs 30 days ago". */
const PREV_QUERY = `
SELECT EmpID, RegionCode, Brand_name, Branch_Name, DiscountType, AdmissionStatus
FROM \`sample.HRMS.Employees_Child\`
WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.HRMS.Employees_Child\`
  WHERE DATE(Uploaded_At) <= DATE_SUB(CURRENT_DATE('Asia/Karachi'), INTERVAL 30 DAY))
`;

const loadPrevRows = unstable_cache(
  async () => {
    const bq = await createBigQueryClient();
    const [raw] = await bq.query({ query: PREV_QUERY });
    return normalizeEmployeesChildRows((raw ?? []) as unknown as BigQueryEmployeesChildRow[]).map((r) => ({
      empId: r.empId, region: r.region, brand: r.brand, branch: r.branch, discount: r.discount, status: r.status,
    }));
  },
  ["children-benefit-prev-v1"],
  { revalidate: TWELVE_HOURS, tags: ["children-benefit"] },
);

/** KPI totals about 30 days ago for the same filters; null when that snapshot can't be read. */
export async function getChildrenBenefitPrev(f: Filters) {
  if (!hasBigQueryCredentials()) return null;
  try {
    const rows = applyFilters(await loadPrevRows(), f);
    if (rows.length === 0) return null;
    const employees = new Set(rows.map((r) => r.empId)).size;
    const at = (d: number) => rows.filter((r) => r.discount === d).length;
    return { children: rows.length, employees, avgPerEmp: rows.length / employees, full: at(100), half: at(50), quarter: at(25) };
  } catch (error) {
    console.error("[children-benefit] 30-day snapshot failed:", error);
    return null;
  }
}

const uniq = (xs: string[]) => [...new Set(xs)].sort();

function countBy<T>(rows: T[], key: (r: T) => string): NameValue[] {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
  return [...m.entries()].map(([name, value]) => ({ name, value }));
}

function applyFilters<T extends Pick<ChildRecord, "region" | "brand" | "branch" | "discount" | "status">>(rows: T[], f: Filters): T[] {
  return rows.filter((r) =>
    (!f.region || r.region === f.region) &&
    (!f.brand || r.brand === f.brand) &&
    (!f.branch || r.branch === f.branch) &&
    (!f.discount || String(r.discount) === f.discount) &&
    (!f.status || r.status === f.status),
  );
}

function statusSplit(rows: ChildRecord[]) {
  let active = 0, sos = 0, suspended = 0;
  for (const r of rows) {
    if (r.status === "Active") active++;
    else if (r.status === "SOS") sos++;
    else suspended++;
  }
  return { active, sos, suspended, total: rows.length };
}

export async function getChildrenBenefitView(filters: Filters): Promise<ChildrenBenefitView> {
  const { mode, rows: all, dataUpdatedTill, refreshedAt, error } = await loadRows();
  const rows = applyFilters(all, filters);

  const empSet = new Set(rows.map((r) => r.empId));
  const full = rows.filter((r) => r.discount === 100).length;
  const half = rows.filter((r) => r.discount === 50).length;
  const quarter = rows.filter((r) => r.discount === 25).length;

  const years = ["2021", "2022", "2023", "2024", "2025", "2026"];
  const growth = years.map((y) => ({ year: y, children: rows.filter((r) => String(r.admissionYear) === y).length }));

  const tierOrder = ["Not Applicable", "CY", "UMY", "EY", "MY", "PY"];
  const tier = tierOrder.map((t) => ({ name: t, value: rows.filter((r) => r.tier === t).length }));

  const brand = countBy(rows, (r) => r.brand).sort((a, b) => b.value - a.value);

  const byRegion = new Map<string, ChildRecord[]>();
  for (const r of rows) {
    let arr = byRegion.get(r.region);
    if (!arr) {
      arr = [];
      byRegion.set(r.region, arr);
    }
    arr.push(r);
  }
  const regions = [...byRegion.entries()]
    .map(([region, rs]) => ({ region, ...statusSplit(rs) }))
    .sort((a, b) => b.total - a.total);

  const byBranch = new Map<string, ChildRecord[]>();
  for (const r of rows) {
    let arr = byBranch.get(r.branch);
    if (!arr) {
      arr = [];
      byBranch.set(r.branch, arr);
    }
    arr.push(r);
  }
  const branchesTop = [...byBranch.entries()]
    .map(([branch, rs]) => ({ branch, region: rs[0].region, ...statusSplit(rs) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const byDept = new Map<string, ChildRecord[]>();
  for (const r of rows) {
    let arr = byDept.get(r.department);
    if (!arr) {
      arr = [];
      byDept.set(r.department, arr);
    }
    arr.push(r);
  }
  const departments = [...byDept.entries()]
    .map(([department, rs]) => ({ department, employees: new Set(rs.map((x) => x.empId)).size, children: rs.length }))
    .sort((a, b) => b.children - a.children);

  const byEmp = new Map<number, ChildRecord[]>();
  for (const r of rows) {
    let arr = byEmp.get(r.empId);
    if (!arr) {
      arr = [];
      byEmp.set(r.empId, arr);
    }
    arr.push(r);
  }
  const topEmployees = [...byEmp.entries()]
    .map(([empId, rs]) => ({ empId, empName: rs[0].empName, department: rs[0].department, branch: rs[0].branch, children: rs.length }))
    .sort((a, b) => b.children - a.children)
    .slice(0, 10);

  return {
    meta: {
      mode, dataUpdatedTill, refreshedAt, refreshRule: "Refreshes twice a day", ...(error ? { error } : {}),
      notes: notes(
        { tone: "info", text: 'How "active" is defined: a child counts as Active when its AdmissionStatus is active. The table also has an IsActive flag, which gives a higher count; AdmissionStatus is used because it follows the school admission record.' },
        unknownNote(countUnknown(rows, ["region", "province", "city", "branch", "brand"]), rows.length, "children", "region, province, city, campus or brand"),
      ),
    },
    options: {
      region: uniq(all.map((r) => r.region)),
      brand: uniq(all.map((r) => r.brand)),
      branch: uniq(all.map((r) => r.branch)),
      discount: ["100", "50", "25"],
      status: ["Active", "SOS", "Suspended"],
    },
    totals: {
      employees: empSet.size,
      children: rows.length,
      avgPerEmp: empSet.size ? rows.length / empSet.size : 0,
      full, half, quarter,
    },
    growth,
    discount: [
      { name: "100% waiver", value: full },
      { name: "50% discount", value: half },
      { name: "25% discount", value: quarter },
    ],
    status: [
      { name: "Active", value: rows.filter((r) => r.status === "Active").length },
      { name: "SOS", value: rows.filter((r) => r.status === "SOS").length },
      { name: "Suspended", value: rows.filter((r) => r.status === "Suspended").length },
    ],
    tier,
    brand,
    regions,
    branchesTop,
    departments,
    topEmployees,
    // Only the first 60 matching rows ever leave the server.
    rows: rows.slice(0, 60).map(({ province, cluster, admissionMonth, ...r }) => r),
    rowsTotal: rows.length,
  };
}
