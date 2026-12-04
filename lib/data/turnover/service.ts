import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { countUnknown, known, notes, unknownNote } from "@/lib/unknown";
import { cached, opt } from "@/lib/data-utils";
import type {
  BigQueryEmployeesStrengthCalcRow,
  BigQueryEmployeesStrengthRow,
  DimensionMetricRow,
  GeoHierarchyProvinceNode,
  TurnoverDashboardData,
  TurnoverDimensionKey,
  TurnoverEmployeeRecord,
  TurnoverFilterParams,
  TurnoverMonthlyRow,
} from "./types";

const DEFAULT_BQ_PROJECT = "sample";
/** Rows sent for the staff table (current staff first); filters narrow the list. */
const EMPLOYEE_TABLE_LIMIT = 500;
const INACTIVE_STATUSES = new Set(["Resigned", "Terminated"]);

/**
 * Query 1: Employees_Strength_calc
 * Monthly and dimensional headcount, new joiners, and leavers aggregation joined with Emails_By_Campus.
 */
export const EMPLOYEES_STRENGTH_CALC_QUERY = `
WITH base AS (
SELECT 
    RegionCode,
    ProvinceName,
    CampusCityName,
    CampusID,
    CampusName,
    BrandName,
    EmploymentType,
    Department,
    DepartmentShortCode,
    Designation,
    Gender,
    DATE_TRUNC(DATE(Uploaded_At), MONTH) AS Month,
    DATE(Uploaded_At) AS Uploaded_Date,
    MAX(DATE(Uploaded_At)) OVER (
        PARTITION BY DATE_TRUNC(DATE(Uploaded_At), MONTH)
    ) AS Max_Month_Date,
    -- A joiner is counted on ONE row only: their last upload in the month that still shows them as joining that month
    -- (on a campus that is in the access table). Otherwise someone who moved campus/department/designation
    -- during the month is counted once in every group and the total is too high.
    MAX(IF(ec.cid IS NOT NULL AND DATE_TRUNC(DATE(JoiningDate), MONTH) = DATE_TRUNC(DATE(Uploaded_At), MONTH), DATE(Uploaded_At), NULL)) OVER (
        PARTITION BY EmployeeID, DATE_TRUNC(DATE(Uploaded_At), MONTH)
    ) AS Joiner_Row_Date,
    EmployeeID,
    JobStatus,
    JoiningDate,
    LastWorkingDay
FROM \`sample.HRMS.Employees_Strength\`
LEFT JOIN (SELECT DISTINCT CampusID AS cid FROM \`sample.Dashboard_Security_and_Access_Management.Emails_By_Campus\`) ec ON CampusID = ec.cid
),
data AS (
SELECT 
    RegionCode,
    ProvinceName,
    CampusCityName,
    CampusID,
    CampusName,
    BrandName,
    EmploymentType,
    Department,
    DepartmentShortCode,
    Designation,
    Gender,
    Month,

    COUNT(DISTINCT CASE 
        WHEN Uploaded_Date = Max_Month_Date
        AND JobStatus NOT IN ('Resigned','Terminated') 
        THEN EmployeeID 
    END) AS EmployeeCount,

    COUNT(DISTINCT CASE 
        WHEN DATE_TRUNC(DATE(JoiningDate), MONTH) = Month
        AND Uploaded_Date = Joiner_Row_Date
        THEN EmployeeID
    END) AS NewJoiners,

    COUNT(DISTINCT CASE 
        WHEN JobStatus IN ('Resigned','Terminated')
        AND DATE_TRUNC(DATE(LastWorkingDay), MONTH) = Month
        THEN EmployeeID 
    END) AS Leavers

FROM base

GROUP BY 
    RegionCode,
    ProvinceName,
    CampusCityName,
    CampusID,
    CampusName,
    BrandName,
    EmploymentType,
    Department,
    DepartmentShortCode,
    Designation,
    Gender,
    Month
)
SELECT d.*, e.GoogleAccounts FROM data d JOIN (SELECT CampusID, STRING_AGG(DISTINCT GoogleAccounts) AS GoogleAccounts FROM \`sample.Dashboard_Security_and_Access_Management.Emails_By_Campus\` GROUP BY CampusID) e ON d.CampusID = e.CampusID
`;

/**
 * Query 2: Employees_Strength
 * Raw employee strength records joined with Emails_By_Campus.
 */
export const EMPLOYEES_STRENGTH_QUERY = `
WITH data AS (
  SELECT * FROM \`sample.HRMS.Employees_Strength\`
  WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.HRMS.Employees_Strength\`)
)
SELECT d.*, e.GoogleAccounts FROM data d JOIN (SELECT CampusID, STRING_AGG(DISTINCT GoogleAccounts) AS GoogleAccounts FROM \`sample.Dashboard_Security_and_Access_Management.Emails_By_Campus\` GROUP BY CampusID) e ON d.CampusID = e.CampusID
`;

function hasBigQueryCredentials(): boolean {
  return true; // sample data only
}

interface BigQueryClientLike {
  query(options: { query: string }): Promise<[Record<string, unknown>[]]>;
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
  return String(val).slice(0, 10);
}

function formatMonthLabel(isoMonth: string): {
  label: string;
  sortKey: number;
} {
  if (!isoMonth) return { label: "Unknown", sortKey: 0 };
  const d = new Date(`${isoMonth.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    return { label: isoMonth, sortKey: 0 };
  }
  const label = d.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const sortKey = d.getUTCFullYear() * 100 + (d.getUTCMonth() + 1);
  return { label, sortKey };
}

function normalizeGender(g?: string | null): "Female" | "Male" {
  const s = (g || "").trim().toLowerCase();
  if (s === "f" || s === "female") return "Female";
  return "Male";
}

interface NormalizedCalcRow {
  regionCode: string;
  provinceName: string;
  campusCityName: string;
  campusId: string;
  campusName: string;
  brandName: string;
  employmentType: string;
  department: string;
  departmentShortCode: string;
  designation: string;
  gender: "Female" | "Male";
  monthIso: string;
  monthLabel: string;
  monthSort: number;
  employeeCount: number;
  newJoiners: number;
  leavers: number;
}

function mapCalcRow(raw: BigQueryEmployeesStrengthCalcRow): NormalizedCalcRow {
  const monthIso = unwrapDateValue(raw.Month);
  const { label, sortKey } = formatMonthLabel(monthIso);
  return {
    regionCode: known(raw.RegionCode),
    provinceName: known(raw.ProvinceName),
    campusCityName: known(raw.CampusCityName),
    campusId: String(raw.CampusID ?? "").trim(),
    campusName: known(raw.CampusName),
    brandName: known(raw.BrandName),
    employmentType:
      String(raw.EmploymentType ?? "Permanent").trim() || "Permanent",
    department: String(raw.Department ?? "General").trim() || "General",
    departmentShortCode: String(raw.DepartmentShortCode ?? "").trim(),
    designation: String(raw.Designation ?? "Staff").trim() || "Staff",
    gender: normalizeGender(raw.Gender),
    monthIso,
    monthLabel: label,
    monthSort: sortKey,
    employeeCount: Number(raw.EmployeeCount ?? 0) || 0,
    newJoiners: Number(raw.NewJoiners ?? 0) || 0,
    leavers: Number(raw.Leavers ?? 0) || 0,
  };
}

function mapEmployeeStrengthRows(
  rawRows: BigQueryEmployeesStrengthRow[],
  latestMonthIso: string,
): TurnoverEmployeeRecord[] {
  // Deduplicate by EmployeeID keeping the latest Uploaded_At record
  const latestByEmp = new Map<
    string,
    { uploadedIso: string; row: BigQueryEmployeesStrengthRow }
  >();

  for (const r of rawRows) {
    const empId = String(r.EmployeeID ?? "").trim();
    if (!empId) continue;
    const uploadedIso = unwrapDateValue(r.Uploaded_At);
    const existing = latestByEmp.get(empId);
    if (!existing || uploadedIso >= existing.uploadedIso) {
      latestByEmp.set(empId, { uploadedIso, row: r });
    }
  }

  const latestYearMonth = latestMonthIso.slice(0, 7);

  return [...latestByEmp.entries()].map(([empId, { uploadedIso, row }]) => {
    const rawStatus = String(row.JobStatus ?? "Active").trim();
    const isResignedOrTerminated =
      rawStatus === "Resigned" || rawStatus === "Terminated";
    const joiningIso = unwrapDateValue(row.JoiningDate);
    const lwdIso = unwrapDateValue(row.LastWorkingDay);

    const isNewJoiner =
      latestYearMonth && joiningIso.slice(0, 7) === latestYearMonth ? 1 : 0;
    const isLeaver =
      isResignedOrTerminated &&
      latestYearMonth &&
      lwdIso.slice(0, 7) === latestYearMonth
        ? 1
        : 0;
    const isActive = !isResignedOrTerminated ? 1 : 0;

    const jobStatus: TurnoverEmployeeRecord["jobStatus"] = isLeaver
      ? "Leaver (This Month)"
      : isNewJoiner
        ? "New Joiner (This Month)"
        : rawStatus || "Active";

    return {
      employeeId: empId,
      fullName:
        String(row.FullName ?? row.EmployeeName ?? `Employee ${empId}`).trim(),
      gender: normalizeGender(row.Gender),
      department: String(row.Department ?? "General").trim() || "General",
      departmentShortCode: String(row.DepartmentShortCode ?? "").trim(),
      designation: String(row.Designation ?? "Staff").trim() || "Staff",
      employmentType:
        String(row.EmploymentType ?? "Permanent").trim() || "Permanent",
      jobStatus,
      brandName: known(row.BrandName),
      campusId: String(row.CampusID ?? "").trim(),
      campusName: known(row.CampusName),
      campusCity: known(row.CampusCityName, row.CampusCity),
      provinceName: known(row.ProvinceName),
      regionCode: known(row.RegionCode),
      joiningDate: joiningIso,
      lastWorkingDay: lwdIso,
      uploadedAt: uploadedIso,
      activeHeadcountWeight: isActive,
      isNewJoinerThisMonth: isNewJoiner,
      isLeaverThisMonth: isLeaver,
    };
  });
}

async function fetchBigQueryTurnoverData(): Promise<{
  calcRows: NormalizedCalcRow[];
  employeeRows: TurnoverEmployeeRecord[];
}> {
  const bq = await createBigQueryClient();
  const [[rawCalcRows], [rawEmpRows]] = await Promise.all([
    bq.query({ query: EMPLOYEES_STRENGTH_CALC_QUERY }),
    bq.query({ query: EMPLOYEES_STRENGTH_QUERY }),
  ]);

  const calcRows = (
    rawCalcRows as unknown as BigQueryEmployeesStrengthCalcRow[]
  ).map(mapCalcRow);

  const latestMonthIso =
    calcRows.reduce(
      (max, r) => (r.monthIso > max ? r.monthIso : max),
      "",
    ) || new Date().toISOString().slice(0, 7) + "-01";

  const employeeRows = mapEmployeeStrengthRows(
    rawEmpRows as unknown as BigQueryEmployeesStrengthRow[],
    latestMonthIso,
  );

  return { calcRows, employeeRows };
}

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort();

function buildDimensionTableFromCalcRows(
  rows: NormalizedCalcRow[],
  getter: (r: NormalizedCalcRow) => string,
): DimensionMetricRow[] {
  const m = new Map<string, NormalizedCalcRow[]>();
  for (const r of rows) {
    const k = getter(r);
    let arr = m.get(k);
    if (!arr) {
      arr = [];
      m.set(k, arr);
    }
    arr.push(r);
  }
  return [...m.entries()]
    .map(([dimensionValue, rs]) => {
      const headcount = rs.reduce((s, x) => s + x.employeeCount, 0);
      const newJoiners = rs.reduce((s, x) => s + x.newJoiners, 0);
      const leavers = rs.reduce((s, x) => s + x.leavers, 0);
      const attritionPct =
        headcount === 0 ? 0 : Number(((leavers / headcount) * 100).toFixed(2));
      return {
        dimensionValue,
        headcount,
        newJoiners,
        leavers,
        attritionPct,
      };
    })
    .sort((a, b) => b.headcount - a.headcount);
}

const loadCachedTurnoverRows = cached(
  "turnover-bq-rows-2",
  fetchBigQueryTurnoverData,
  { compress: true },
);

function buildTurnoverDashboardView(
  allCalcRows: NormalizedCalcRow[],
  allEmpRows: TurnoverEmployeeRecord[],
  filters: TurnoverFilterParams,
  projectId: string,
  queryError?: string,
): TurnoverDashboardData {
  const filteredCalc = allCalcRows.filter(
    (r) =>
      (!filters.brandName || r.brandName === filters.brandName) &&
      (!filters.campusName || r.campusName === filters.campusName) &&
      (!filters.provinceName || r.provinceName === filters.provinceName) &&
      (!filters.campusCityName || r.campusCityName === filters.campusCityName) &&
      (!filters.department || r.department === filters.department) &&
      (!filters.designation || r.designation === filters.designation) &&
      (!filters.employmentType || r.employmentType === filters.employmentType) &&
      (!filters.regionCode || r.regionCode === filters.regionCode),
  );

  const filteredEmployees = allEmpRows.filter(
    (r) =>
      (!filters.brandName || r.brandName === filters.brandName) &&
      (!filters.campusName || r.campusName === filters.campusName) &&
      (!filters.provinceName || r.provinceName === filters.provinceName) &&
      (!filters.campusCityName || r.campusCity === filters.campusCityName) &&
      (!filters.department || r.department === filters.department) &&
      (!filters.designation || r.designation === filters.designation) &&
      (!filters.employmentType || r.employmentType === filters.employmentType) &&
      (!filters.regionCode || r.regionCode === filters.regionCode),
  );

  // Monthly series from Query 1 (Employees_Strength_calc)
  const byMonth = new Map<
    number,
    { label: string; rows: NormalizedCalcRow[] }
  >();
  for (const r of filteredCalc) {
    const entry = byMonth.get(r.monthSort) ?? {
      label: r.monthLabel,
      rows: [],
    };
    entry.rows.push(r);
    byMonth.set(r.monthSort, entry);
  }

  const sortedMonths = [...byMonth.entries()].sort((a, b) => a[0] - b[0]);

  const monthlyAnalysis: TurnoverMonthlyRow[] = sortedMonths.map(
    ([, { label, rows }], idx) => {
      const headcount = rows.reduce((s, x) => s + x.employeeCount, 0);
      const newJoiners = rows.reduce((s, x) => s + x.newJoiners, 0);
      const leavers = rows.reduce((s, x) => s + x.leavers, 0);
      return {
        month: label,
        monthIndex: idx + 1,
        headcount,
        newJoiners,
        leavers,
        netChange: newJoiners - leavers,
        attritionPct:
          headcount === 0
            ? 0
            : Number(((leavers / headcount) * 100).toFixed(2)),
      };
    },
  );

  const latestMonthEntry = sortedMonths[sortedMonths.length - 1];
  const currentMonthCalcRows = latestMonthEntry
    ? latestMonthEntry[1].rows
    : [];
  const currentMonthSummary = monthlyAnalysis[monthlyAnalysis.length - 1] ?? {
    month: "â€”",
    headcount: 0,
    newJoiners: 0,
    leavers: 0,
    attritionPct: 0,
  };
  const prevMonthSummary = monthlyAnalysis[monthlyAnalysis.length - 2] ?? {
    headcount: 0,
    newJoiners: 0,
    leavers: 0,
    attritionPct: 0,
  };

  const pctDelta = (c: number, p: number) =>
    p === 0 ? 0 : Number((((c - p) / p) * 100).toFixed(1));

  const femaleHc = currentMonthCalcRows
    .filter((r) => r.gender === "Female")
    .reduce((s, r) => s + xOrZero(r.employeeCount), 0);
  const maleHc = currentMonthCalcRows
    .filter((r) => r.gender === "Male")
    .reduce((s, r) => s + xOrZero(r.employeeCount), 0);

  const genderDistribution = [
    { name: "Female", value: femaleHc },
    { name: "Male", value: maleHc },
  ].filter((g) => g.value > 0);

  const dimensionBreakdowns: Record<
    TurnoverDimensionKey,
    DimensionMetricRow[]
  > = {
    Designation: buildDimensionTableFromCalcRows(
      currentMonthCalcRows,
      (r) => r.designation,
    ),
    Department: buildDimensionTableFromCalcRows(
      currentMonthCalcRows,
      (r) => r.department,
    ),
    BrandName: buildDimensionTableFromCalcRows(
      currentMonthCalcRows,
      (r) => r.brandName,
    ),
    CampusName: buildDimensionTableFromCalcRows(
      currentMonthCalcRows,
      (r) => r.campusName,
    ),
    EmploymentType: buildDimensionTableFromCalcRows(
      currentMonthCalcRows,
      (r) => r.employmentType,
    ),
    RegionCode: buildDimensionTableFromCalcRows(
      currentMonthCalcRows,
      (r) => r.regionCode,
    ),
  };

  // Geographic hierarchy from current month calc rows
  const byProv = new Map<string, NormalizedCalcRow[]>();
  for (const r of currentMonthCalcRows) {
    byProv.set(r.provinceName, [
      ...(byProv.get(r.provinceName) ?? []),
      r,
    ]);
  }
  const geoHierarchy: GeoHierarchyProvinceNode[] = [...byProv.entries()]
    .map(([provinceName, pRows]) => {
      const byCity = new Map<string, NormalizedCalcRow[]>();
      for (const r of pRows) {
        byCity.set(r.campusCityName, [
          ...(byCity.get(r.campusCityName) ?? []),
          r,
        ]);
      }
      const cities = [...byCity.entries()].map(([cityName, cRows]) => {
        const byCampus = new Map<string, NormalizedCalcRow[]>();
        for (const r of cRows) {
          byCampus.set(r.campusName, [
            ...(byCampus.get(r.campusName) ?? []),
            r,
          ]);
        }
        const campuses = [...byCampus.entries()].map(
          ([campusName, caRows]) => ({
            campusName,
            regionCode: caRows[0]?.regionCode ?? "",
            headcount: caRows.reduce((s, x) => s + x.employeeCount, 0),
            newJoiners: caRows.reduce((s, x) => s + x.newJoiners, 0),
            leavers: caRows.reduce((s, x) => s + x.leavers, 0),
          }),
        );
        return {
          cityName,
          headcount: campuses.reduce((s, c) => s + c.headcount, 0),
          campuses,
        };
      });
      return {
        provinceName,
        headcount: pRows.reduce((s, x) => s + x.employeeCount, 0),
        newJoiners: pRows.reduce((s, x) => s + x.newJoiners, 0),
        leavers: pRows.reduce((s, x) => s + x.leavers, 0),
        cities,
      };
    })
    .sort((a, b) => b.headcount - a.headcount);

  const regionAttritionTable = dimensionBreakdowns.RegionCode.map((r) => ({
    regionCode: r.dimensionValue,
    employeeCount: r.headcount,
    leavers: r.leavers,
    attritionPct: r.attritionPct,
  }));

  return {
    meta: {
      mode: "bigquery",
      projectId,
      currentMonthLabel: currentMonthSummary.month,
      dataUpdatedTill: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      refreshedAt: new Date().toISOString(),
      refreshRule: "Refreshes twice a day",
      ...(queryError ? { error: queryError } : {}),
      notes: notes(
        unknownNote(
          countUnknown(filteredEmployees, ["regionCode", "provinceName", "brandName", "campusName", "campusCity"]),
          filteredEmployees.length,
          "staff records",
          "region, province, brand, campus or city",
        ),
      ),
    },
    filterOptions: {
      brands: uniq(allCalcRows.map((r) => r.brandName)),
      campuses: uniq(allCalcRows.map((r) => r.campusName)),
      provinces: uniq(allCalcRows.map((r) => r.provinceName)),
      cities: uniq(allCalcRows.map((r) => r.campusCityName)),
      departments: uniq(allCalcRows.map((r) => r.department)),
      designations: uniq(allCalcRows.map((r) => r.designation)),
      employmentTypes: uniq(allCalcRows.map((r) => r.employmentType)),
      regionCodes: uniq(allCalcRows.map((r) => r.regionCode)),
    },
    currentMonthKpis: {
      headcount: {
        current: currentMonthSummary.headcount,
        prev: prevMonthSummary.headcount,
        deltaPct: pctDelta(
          currentMonthSummary.headcount,
          prevMonthSummary.headcount,
        ),
      },
      newJoiners: {
        current: currentMonthSummary.newJoiners,
        prev: prevMonthSummary.newJoiners,
        deltaPct: pctDelta(
          currentMonthSummary.newJoiners,
          prevMonthSummary.newJoiners,
        ),
      },
      leavers: {
        current: currentMonthSummary.leavers,
        prev: prevMonthSummary.leavers,
        deltaPct: pctDelta(
          currentMonthSummary.leavers,
          prevMonthSummary.leavers,
        ),
      },
      attritionPct: {
        current: currentMonthSummary.attritionPct,
        prev: prevMonthSummary.attritionPct,
        deltaPts: Number(
          (
            currentMonthSummary.attritionPct - prevMonthSummary.attritionPct
          ).toFixed(2),
        ),
      },
    },
    monthlyAnalysis,
    genderDistribution,
    dimensionBreakdowns,
    geoHierarchy,
    regionAttritionTable,
    // Only what the table shows: no emails, ids, dates or other columns go to the browser.
    // All ~7,400 staff (incl. resigned) made this page ~2.2 MB and slow even from cache, so send the
    // first rows only (current staff first); filters above narrow the list to anyone else.
    employeeDetailTotal: filteredEmployees.length,
    employeeDetailRows: [...filteredEmployees]
      .sort((a, b) => Number(INACTIVE_STATUSES.has(a.jobStatus)) - Number(INACTIVE_STATUSES.has(b.jobStatus)))
      .slice(0, EMPLOYEE_TABLE_LIMIT)
      .map((e) => ({
      employeeId: e.employeeId,
      fullName: e.fullName,
      department: e.department,
      designation: e.designation,
      employmentType: e.employmentType,
      jobStatus: e.jobStatus,
      campusName: e.campusName,
      campusCity: e.campusCity,
    })),
  };
}

function xOrZero(v: number): number {
  return Number.isFinite(v) ? v : 0;
}

const loadCachedTurnoverView = cached(
  "turnover-dashboard-view-2",
  async (
    brandName: string | null,
    campusName: string | null,
    provinceName: string | null,
    campusCityName: string | null,
    department: string | null,
    designation: string | null,
    employmentType: string | null,
    regionCode: string | null,
    projectId: string,
  ): Promise<TurnoverDashboardData> => {
    const res = await loadCachedTurnoverRows();
    if (!res) {
      throw new Error("Turnover sample data snapshot returned null");
    }
    return buildTurnoverDashboardView(
      res.calcRows,
      res.employeeRows,
      {
        brandName: brandName ?? undefined,
        campusName: campusName ?? undefined,
        provinceName: provinceName ?? undefined,
        campusCityName: campusCityName ?? undefined,
        department: department ?? undefined,
        designation: designation ?? undefined,
        employmentType: employmentType ?? undefined,
        regionCode: regionCode ?? undefined,
      },
      projectId,
    );
  },
  { compress: true },
);

export async function getTurnoverDashboardData(
  filters: TurnoverFilterParams = {},
): Promise<TurnoverDashboardData> {
  const isBq = hasBigQueryCredentials();
  const projectId =
    process.env.BIGQUERY_PROJECT_ID ||
    process.env.GCP_PROJECT_ID ||
    DEFAULT_BQ_PROJECT;

  if (!isBq) {
    return buildTurnoverDashboardView(
      [],
      [],
      filters,
      projectId,
      "Unable to load live data: sample data credentials are not configured.",
    );
  }

  const cachedData = await loadCachedTurnoverView(
    opt(filters.brandName),
    opt(filters.campusName),
    opt(filters.provinceName),
    opt(filters.campusCityName),
    opt(filters.department),
    opt(filters.designation),
    opt(filters.employmentType),
    opt(filters.regionCode),
    projectId,
  );

  if (!cachedData) {
    return buildTurnoverDashboardView(
      [],
      [],
      filters,
      projectId,
      "Unable to load live data from sample data.",
    );
  }

  return cachedData;
}
