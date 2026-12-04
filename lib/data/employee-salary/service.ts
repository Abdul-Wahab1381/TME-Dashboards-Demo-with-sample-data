import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { cached, opt } from "@/lib/data-utils";
import { countUnknown, known, notes, UNKNOWN, unknownNote } from "@/lib/unknown";
import type {
  BigQueryEmployeeSalaryNetSRow,
  BigQueryEmployeeSalaryRow,
  EmployeePayrollRecord,
  EmployeeSalaryDashboardData,
  EmployeeSalaryFilterParams,
  EmployeeType,
  SalaryDimensionBreakdownRow,
} from "./types";

const DEFAULT_BQ_PROJECT = "sample";

/**
 * Query 1: Employee_Salary_NetS
 */
export const EMPLOYEE_SALARY_NETS_QUERY = `
WITH data AS (
  -- only the columns the dashboard uses (was SELECT i.* + every campus email on each of ~70k rows,
  -- which made the uncached load take over a minute)
  SELECT
    i.EmployeeId, i.EmployeeName, i.EmployeeType, i.Designation, i.Campus, i.Department, i.PayMonth,
    i.GrossSalary, i.TotalGrossSalary, i.Tax, i.ProvidentFund, i.HealthInsurance, i.TotalDeduction, i.NetSalary,
  	PARSE_DATE(
      '%B-%Y',
      REGEXP_EXTRACT(PayMonth, r'([A-Za-z]+-\\d{4})$')
    ) AS MonthYearDate,
    t.RegionCode,
    t.CampusName,
    CAST(t.code AS STRING) AS BranchCode
  FROM \`sample.HRMS.Employee_Salary_NetS\` i
  -- Campus name and region come from the HR campus list (latest Employees_Strength upload),
  -- linked by branch code through the access table. The Service Hub tickets table was used before,
  -- but it stopped updating and misses 11 campus codes.
  LEFT JOIN (
    SELECT SAFE_CAST(e.BranchCode AS INT64) AS code, ANY_VALUE(s.CampusName) AS CampusName, ANY_VALUE(s.RegionCode) AS RegionCode
    FROM (SELECT DISTINCT BranchCode, CampusID FROM \`sample.Dashboard_Security_and_Access_Management.Emails_By_Campus\` WHERE BranchCode IS NOT NULL) e
    JOIN (SELECT CampusID, CampusName, RegionCode FROM \`sample.HRMS.Employees_Strength\`
          WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.HRMS.Employees_Strength\`)) s ON s.CampusID = e.CampusID
    GROUP BY 1
  ) t ON SAFE_CAST(TRIM(CAST(i.CampusCode AS STRING)) AS INT64) = t.code
)
SELECT * FROM data
`;

/**
 * Query 2: Employee_Salary
 */
export const EMPLOYEE_SALARY_QUERY = `
SELECT * FROM \`sample.HRMS.Employee_Salary\`
`;

/** Rows sent for the employee table (sorted by salary); the dropdown still lists every employee. */
const EMPLOYEE_TABLE_LIMIT = 300;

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

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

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
  return "";
}

function parsePayMonthInfo(
  rawPayMonth: string | null | undefined,
  rawMonthYearDate: string | { value?: string } | Date | null | undefined,
): { payMonth: string; payYear: string; monthSort: number; longLabel: string } {
  const iso = unwrapDateValue(rawMonthYearDate);
  if (iso && /^\d{4}-\d{2}/.test(iso)) {
    const year = Number(iso.slice(0, 4));
    const monthIdx = Math.max(0, Math.min(11, Number(iso.slice(5, 7)) - 1));
    return {
      payMonth: `${MONTH_SHORT[monthIdx]} ${year}`,
      payYear: String(year),
      monthSort: year * 100 + (monthIdx + 1),
      longLabel: `${MONTH_LONG[monthIdx]} ${year}`,
    };
  }

  // Pay-month text ends in "<Month>-<Year>": "RMS-OCT-2026", "TMUC SS April-2026", "TMUC-SS-July-25".
  // A two-digit year ("25") is read as 2025.
  const raw = String(rawPayMonth ?? "").trim();
  const match = raw.match(/([A-Za-z]+)[-\s]+(\d{4}|\d{2})$/);
  if (match) {
    const mName = match[1].toLowerCase();
    const year = match[2].length === 2 ? 2000 + Number(match[2]) : Number(match[2]);
    const idx = MONTH_LONG.findIndex(
      (m) =>
        m.toLowerCase() === mName ||
        m.slice(0, 3).toLowerCase() === mName.slice(0, 3),
    );
    if (idx >= 0) {
      return {
        payMonth: `${MONTH_SHORT[idx]} ${year}`,
        payYear: String(year),
        monthSort: year * 100 + (idx + 1),
        longLabel: `${MONTH_LONG[idx]} ${year}`,
      };
    }
  }

  // Unreadable label: never invent a month. monthSort 0 keeps it out of "data till".
  return {
    payMonth: UNKNOWN,
    payYear: UNKNOWN,
    monthSort: 0,
    longLabel: UNKNOWN,
  };
}

function toNum(val: number | string | null | undefined): number {
  if (val == null || val === "") return 0;
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function normalizeEmployeeType(raw: string | null | undefined): EmployeeType {
  const s = String(raw ?? "").trim();
  if (!s) return "Permanent Faculty";
  const lower = s.toLowerCase();
  if (lower.includes("visit") || lower.includes("adjunct")) {
    return "Visiting & Adjunct";
  }
  if (lower.includes("contract")) {
    return "Contractual Faculty";
  }
  if (lower.includes("manage") || lower.includes("corp") || lower.includes("head")) {
    return "Management & Corporate";
  }
  if (lower.includes("support") || lower.includes("admin")) {
    return "Support & Admin Staff";
  }
  if (lower.includes("perm") || lower.includes("faculty") || lower.includes("regular")) {
    return "Permanent Faculty";
  }
  return s;
}

function normalizeBigQuerySalaryRows(
  netSRows: BigQueryEmployeeSalaryNetSRow[],
  empSalaryRows: BigQueryEmployeeSalaryRow[],
): EmployeePayrollRecord[] {
  const sourceRows = netSRows.length > 0 ? netSRows : empSalaryRows;
  const records: EmployeePayrollRecord[] = [];

  // Build supplemental lookup from Query 2 (`Employee_Salary`) if both tables have rows
  const supplementalByEmpId = new Map<string, BigQueryEmployeeSalaryRow>();
  if (netSRows.length > 0 && empSalaryRows.length > 0) {
    for (const r of empSalaryRows) {
      const id = String(
        r.EmployeeID ?? r.EmployeeId ?? r.EmployeeCode ?? r.EmpCode ?? "",
      ).trim();
      if (id && !supplementalByEmpId.has(id)) {
        supplementalByEmpId.set(id, r);
      }
    }
  }

  sourceRows.forEach((row, idx) => {
    const rawId = String(
      row.EmployeeID ??
        row.EmployeeId ??
        row.EmployeeCode ??
        row.EmpCode ??
        "",
    ).trim();
    const supp = rawId ? supplementalByEmpId.get(rawId) : undefined;
    const employeeName =
      String(
        row.EmployeeName ??
          row.Employee_Name ??
          row.FullName ??
          row.Name ??
          supp?.EmployeeName ??
          "",
      ).trim() || `Employee ${idx + 1}`;
    const employeeId = rawId || `NSE-EMP-${1000 + idx}`;

    const department =
      String(
        row.Department ??
          row.DepartmentName ??
          supp?.Department ??
          "Academic Operations",
      ).trim() || "Academic Operations";
    const designation =
      String(
        row.Designation ?? row.JobTitle ?? supp?.Designation ?? "Faculty Member",
      ).trim() || "Faculty Member";
    // HR campus list first, then the salary file's own campus text ("Brand : Campus"), else "Unknown"
    const campusName = known(
      row.CampusName,
      String(row.Campus ?? "").split(" : ").pop(),
      supp?.CampusName,
    );
    // never guess a region: missing stays "Unknown"
    const regionCode = known(row.RegionCode, row.Region, supp?.RegionCode);
    const employeeType = normalizeEmployeeType(
      row.EmployeeType ??
        row.Employee_Type ??
        row.EmploymentType ??
        supp?.EmployeeType ??
        supp?.EmploymentType,
    );

    const monthInfo = parsePayMonthInfo(row.PayMonth, row.MonthYearDate);

    const grossSalary = toNum(
      row.TotalGrossSalary ??
        row.GrossSalary ??
        row.Gross_Salary ??
        row.BasicSalary,
    );
    const tax = toNum(row.Tax ?? row.IncomeTax);
    const providentFund = toNum(
      row.ProvidentFund ?? row.Provident_Fund ?? row.PF,
    );
    const healthInsurance = toNum(
      row.HealthInsurance ?? row.Health_Insurance ?? row.MedicalInsurance,
    );
    const rawTotalDeduction = toNum(
      row.TotalDeduction ?? row.Total_Deduction ?? row.Deduction,
    );
    const componentDeduction = tax + providentFund + healthInsurance;
    const totalDeduction =
      rawTotalDeduction > 0 ? rawTotalDeduction : componentDeduction;
    const rawNetSalary = toNum(
      row.NetSalary ?? row.Net_Salary ?? row.NetPay,
    );
    const netSalary =
      rawNetSalary > 0
        ? rawNetSalary
        : Math.max(0, grossSalary - totalDeduction);

    records.push({
      employeeId,
      employeeName,
      department,
      designation,
      campusName,
      regionCode,
      employeeType,
      payMonth: monthInfo.payMonth,
      payYear: monthInfo.payYear,
      monthSort: monthInfo.monthSort,
      grossSalary,
      tax,
      providentFund,
      healthInsurance,
      totalDeduction,
      netSalary,
    });
  });

  return records;
}

const uniq = (items: string[]) => [...new Set(items)].sort();

function buildDimensionBreakdown(
  rows: EmployeePayrollRecord[],
  keyFn: (r: EmployeePayrollRecord) => string,
): SalaryDimensionBreakdownRow[] {
  const groups = new Map<string, EmployeePayrollRecord[]>();
  for (const r of rows) {
    const k = keyFn(r);
    let arr = groups.get(k);
    if (!arr) {
      arr = [];
      groups.set(k, arr);
    }
    arr.push(r);
  }

  return [...groups.entries()]
    .map(([name, rs]) => {
      const uniqueMonths = Math.max(1, new Set(rs.map((x) => x.payMonth)).size);
      const uniqueEmployees = Math.max(
        1,
        new Set(rs.map((x) => x.employeeId)).size,
      );
      const avgMonthlyHC = Number((rs.length / uniqueMonths).toFixed(1));
      const totalGrossSalary = rs.reduce((s, x) => s + x.grossSalary, 0);
      // Average monthly salary per employee in this group
      const avgSalaryPerEmployee = Math.round(
        totalGrossSalary / Math.max(1, rs.length),
      );
      return {
        name,
        avgMonthlyHC: Math.max(uniqueEmployees, Math.round(avgMonthlyHC)),
        avgSalaryPerEmployee,
        totalGrossSalary,
      };
    })
    .sort((a, b) => b.totalGrossSalary - a.totalGrossSalary);
}

/*
  ~70k salary rows are over the 2 MB cache limit even when gzipped, so they were never cached and every
  visit queried sample data again. Store them column by column instead: text columns as a list of unique
  values + an index per row (names, campuses and months repeat a lot), number columns as plain arrays.
*/
type PackedRows = { n: number; text: Record<string, { dict: string[]; idx: number[] }>; num: Record<string, number[]> };

function packRows(rows: EmployeePayrollRecord[]): PackedRows {
  const packed: PackedRows = { n: rows.length, text: {}, num: {} };
  if (rows.length === 0) return packed;
  for (const key of Object.keys(rows[0]) as (keyof EmployeePayrollRecord)[]) {
    if (typeof rows[0][key] === "number") {
      packed.num[key] = rows.map((r) => Number(r[key]) || 0);
    } else {
      const pos = new Map<string, number>();
      const dict: string[] = [];
      const idx = rows.map((r) => {
        const v = String(r[key] ?? "");
        let i = pos.get(v);
        if (i === undefined) { i = dict.length; dict.push(v); pos.set(v, i); }
        return i;
      });
      packed.text[key] = { dict, idx };
    }
  }
  return packed;
}

function unpackRows(p: PackedRows): EmployeePayrollRecord[] {
  const out: Record<string, unknown>[] = Array.from({ length: p.n }, () => ({}));
  for (const [key, col] of Object.entries(p.text)) col.idx.forEach((i, r) => { out[r][key] = col.dict[i]; });
  for (const [key, col] of Object.entries(p.num)) col.forEach((v, r) => { out[r][key] = v; });
  return out as unknown as EmployeePayrollRecord[];
}

const loadPackedEmployeeSalaryRows = cached(
  "employee-salary-bq-rows-5",
  async (): Promise<{ packed: PackedRows; repeatedRows: number; repeatedGross: number }> => {
    const r = await fetchEmployeeSalaryRows();
    return { packed: packRows(r.rows), repeatedRows: r.repeatedRows, repeatedGross: r.repeatedGross };
  },
  { compress: true },
);

async function loadCachedEmployeeSalaryRows(): Promise<{ rows: EmployeePayrollRecord[]; repeatedRows: number; repeatedGross: number } | null> {
  const s = await loadPackedEmployeeSalaryRows();
  return s ? { rows: unpackRows(s.packed), repeatedRows: s.repeatedRows, repeatedGross: s.repeatedGross } : null;
}

const fetchEmployeeSalaryRows = (
  async (): Promise<{ rows: EmployeePayrollRecord[]; repeatedRows: number; repeatedGross: number }> => {
    const bq = await createBigQueryClient();
    const [[netSRaw], [empSalaryRaw]] = await Promise.all([
      bq.query({ query: EMPLOYEE_SALARY_NETS_QUERY }),
      bq
        .query({ query: EMPLOYEE_SALARY_QUERY })
        .catch(() => [[]] as [Record<string, unknown>[]]),
    ]);
    const netS = (netSRaw ?? []) as unknown as BigQueryEmployeeSalaryNetSRow[];

    // Rows that repeat the same employee + pay-month text are KEPT (business default) but counted for a note.
    const seen = new Set<string>();
    let repeatedRows = 0;
    let repeatedGross = 0;
    for (const r of netS) {
      const key = `${String(r.EmployeeId ?? r.EmployeeID ?? "").trim()}|${String(r.PayMonth ?? "").trim()}`;
      if (seen.has(key)) {
        repeatedRows++;
        repeatedGross += toNum(r.TotalGrossSalary ?? r.GrossSalary ?? r.Gross_Salary ?? r.BasicSalary);
      } else seen.add(key);
    }

    return {
      rows: normalizeBigQuerySalaryRows(
        netS,
        (empSalaryRaw ?? []) as unknown as BigQueryEmployeeSalaryRow[],
      ),
      repeatedRows,
      repeatedGross,
    };
  }
);

function buildEmployeeSalaryDashboardView(
  allRows: EmployeePayrollRecord[],
  filters: EmployeeSalaryFilterParams,
  projectId: string,
  queryError?: string,
  quality: { repeatedRows: number; repeatedGross: number } = { repeatedRows: 0, repeatedGross: 0 },
): EmployeeSalaryDashboardData {
  const filtered = allRows.filter(
    (r) =>
      (!filters.department || r.department === filters.department) &&
      (!filters.campusName || r.campusName === filters.campusName) &&
      (!filters.regionCode || r.regionCode === filters.regionCode) &&
      (!filters.employeeType || r.employeeType === filters.employeeType) &&
      (!filters.employeeName || r.employeeName === filters.employeeName) &&
      (!filters.payMonth || r.payMonth === filters.payMonth),
  );

  // 1. 5 KPI Scorecards
  const totalGrossSalary = filtered.reduce((s, r) => s + r.grossSalary, 0);
  const totalDeduction = filtered.reduce((s, r) => s + r.totalDeduction, 0);
  const netSalary = filtered.reduce((s, r) => s + r.netSalary, 0);

  const campusBreakdown = buildDimensionBreakdown(
    filtered,
    (r) => r.campusName,
  );
  const departmentBreakdown = buildDimensionBreakdown(
    filtered,
    (r) => r.department,
  );
  const designationBreakdown = buildDimensionBreakdown(
    filtered,
    (r) => r.designation,
  );
  const employeeTypeBreakdown = buildDimensionBreakdown(
    filtered,
    (r) => r.employeeType,
  );

  const highestCampus = [...campusBreakdown].sort(
    (a, b) => b.avgSalaryPerEmployee - a.avgSalaryPerEmployee,
  )[0] ?? { name: "N/A", avgSalaryPerEmployee: 0 };

  const highestDept = [...departmentBreakdown].sort(
    (a, b) => b.avgSalaryPerEmployee - a.avgSalaryPerEmployee,
  )[0] ?? { name: "N/A", avgSalaryPerEmployee: 0 };

  // Compute real "vs before" baseline across matching non-month rows
  const nonMonthMatched = allRows.filter(
    (r) =>
      r.monthSort > 0 &&
      (!filters.department || r.department === filters.department) &&
      (!filters.campusName || r.campusName === filters.campusName) &&
      (!filters.regionCode || r.regionCode === filters.regionCode) &&
      (!filters.employeeType || r.employeeType === filters.employeeType) &&
      (!filters.employeeName || r.employeeName === filters.employeeName),
  );
  const allSliceMonthsMap = new Map<
    string,
    { sort: number; rows: EmployeePayrollRecord[] }
  >();
  for (const r of nonMonthMatched) {
    const entry = allSliceMonthsMap.get(r.payMonth) ?? {
      sort: r.monthSort,
      rows: [],
    };
    entry.rows.push(r);
    allSliceMonthsMap.set(r.payMonth, entry);
  }
  const allSliceMonths = [...allSliceMonthsMap.entries()].sort(
    (a, b) => a[1].sort - b[1].sort,
  );

  function summarizeSalarySlice(rs: EmployeePayrollRecord[]) {
    const gross = rs.reduce((s, r) => s + r.grossSalary, 0);
    const ded = rs.reduce((s, r) => s + r.totalDeduction, 0);
    const net = rs.reduce((s, r) => s + r.netSalary, 0);
    const campRows = rs.filter((r) => r.campusName === highestCampus.name);
    const deptRows = rs.filter((r) => r.department === highestDept.name);
    const campAvg =
      campRows.length > 0
        ? Math.round(
            campRows.reduce((s, r) => s + r.grossSalary, 0) / campRows.length,
          )
        : 0;
    const deptAvg =
      deptRows.length > 0
        ? Math.round(
            deptRows.reduce((s, r) => s + r.grossSalary, 0) / deptRows.length,
          )
        : 0;
    return {
      totalGrossSalary: gross,
      totalDeduction: ded,
      netSalary: net,
      topCampusAvgSalary: campAvg,
      topDeptAvgSalary: deptAvg,
    };
  }

  let prevKpis: EmployeeSalaryDashboardData["prevKpis"];
  if (filters.payMonth) {
    const idx = allSliceMonths.findIndex(([m]) => m === filters.payMonth);
    if (idx > 0) {
      const [prevMo, { rows: prevRows }] = allSliceMonths[idx - 1];
      prevKpis = {
        label: `vs ${prevMo}`,
        ...summarizeSalarySlice(prevRows),
      };
    }
  } else if (allSliceMonths.length >= 2) {
    const [currMo, { rows: currRows }] =
      allSliceMonths[allSliceMonths.length - 1];
    const [prevMo, { rows: prevRows }] =
      allSliceMonths[allSliceMonths.length - 2];
    const currSum = summarizeSalarySlice(currRows);
    const prevSum = summarizeSalarySlice(prevRows);
    prevKpis = {
      label: `${currMo} vs ${prevMo}`,
      currentGross: currSum.totalGrossSalary,
      currentDeduction: currSum.totalDeduction,
      currentNet: currSum.netSalary,
      currentTopCampusAvg: currSum.topCampusAvgSalary,
      currentTopDeptAvg: currSum.topDeptAvgSalary,
      ...prevSum,
    };
  }

  // 2. Top Charts & Middle Chart
  // Trend charts always show every month for the selected slice (campus / department / employee...),
  // even when one pay month is picked: the CEO opened one employee and saw a single point (Oct only).
  const byMonth = new Map<
    string,
    { sort: number; rows: EmployeePayrollRecord[] }
  >();
  for (const r of nonMonthMatched) {
    const entry = byMonth.get(r.payMonth) ?? { sort: r.monthSort, rows: [] };
    entry.rows.push(r);
    byMonth.set(r.payMonth, entry);
  }
  const sortedMonths = [...byMonth.entries()].sort(
    (a, b) => a[1].sort - b[1].sort,
  );

  const grossVsNetTrend = sortedMonths.map(([payMonth, { rows }]) => ({
    payMonth,
    TotalGrossSalary: rows.reduce((s, r) => s + r.grossSalary, 0),
    NetSalary: rows.reduce((s, r) => s + r.netSalary, 0),
  }));

  const deductionsTrend = sortedMonths.map(([payMonth, { rows }]) => ({
    payMonth,
    TotalDeduction: rows.reduce((s, r) => s + r.totalDeduction, 0),
    Tax: rows.reduce((s, r) => s + r.tax, 0),
    ProvidentFund: rows.reduce((s, r) => s + r.providentFund, 0),
    HealthInsurance: rows.reduce((s, r) => s + r.healthInsurance, 0),
  }));

  // Yearly TotalGrossSalary (line) vs Avg Monthly HC By Year (bar combo chart)
  const byYear = new Map<string, EmployeePayrollRecord[]>();
  for (const r of nonMonthMatched) {
    let arr = byYear.get(r.payYear);
    if (!arr) {
      arr = [];
      byYear.set(r.payYear, arr);
    }
    arr.push(r);
  }
  const yearlyGrossVsHc = [...byYear.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([year, rs]) => {
      const monthsInYear = Math.max(
        1,
        new Set(rs.map((x) => x.payMonth)).size,
      );
      return {
        year,
        TotalGrossSalary: rs.reduce((s, x) => s + x.grossSalary, 0),
        AvgMonthlyHC: Math.round(rs.length / monthsInYear),
      };
    });

  // 3. Employee Detail Table (aggregated per employee across selected months)
  const byEmployee = new Map<string, EmployeePayrollRecord[]>();
  for (const r of filtered) {
    let arr = byEmployee.get(r.employeeId);
    if (!arr) {
      arr = [];
      byEmployee.set(r.employeeId, arr);
    }
    arr.push(r);
  }

  const allEmployeeDetailRows = [...byEmployee.entries()]
    .map(([employeeId, rs]) => {
      const first = rs[0];
      const count = Math.max(1, rs.length);
      const avgMonthlySalary = Math.round(
        rs.reduce((s, x) => s + x.grossSalary, 0) / count,
      );
      const avgMonthlyDeduction = Math.round(
        rs.reduce((s, x) => s + x.totalDeduction, 0) / count,
      );
      return {
        employeeId,
        employeeName: first.employeeName,
        department: first.department,
        designation: first.designation,
        campusName: first.campusName,
        regionCode: first.regionCode,
        employeeType: first.employeeType,
        avgMonthlySalary,
        avgMonthlyDeduction,
        avgNetSalary: avgMonthlySalary - avgMonthlyDeduction,
      };
    })
    .sort((a, b) => b.avgMonthlySalary - a.avgMonthlySalary);
  // Sending all ~6,000 employees made every filter change download ~1.9 MB (slow, and more salary data
  // in the browser than a screen needs). Send the top rows; pick a campus, department or employee to narrow.
  const employeeDetailTotal = allEmployeeDetailRows.length;
  const employeeDetailRows = allEmployeeDetailRows.slice(0, EMPLOYEE_TABLE_LIMIT);

  // "data till" uses only pay months that could be read (monthSort > 0)
  const sortedAllMonths = allRows
    .filter((r) => r.monthSort > 0)
    .sort((a, b) => a.monthSort - b.monthSort)
    .map((r) => r.payMonth);
  const allMonthsOrdered = [...new Set(sortedAllMonths)];
  const latestMonthLabel =
    allMonthsOrdered[allMonthsOrdered.length - 1] ?? "—";
  const allEmployeeTypes = uniq(allRows.map((r) => r.employeeType)) as EmployeeType[];
  const netGap = filtered.reduce(
    (acc, r) => {
      const gap = r.netSalary - (r.grossSalary - r.totalDeduction);
      return Math.abs(gap) > 1 ? { rows: acc.rows + 1, amount: acc.amount + gap } : acc;
    },
    { rows: 0, amount: 0 },
  );

  return {
    meta: {
      mode: "bigquery",
      projectId,
      updatedTillMonth: latestMonthLabel,
      refreshedAt: new Date().toISOString(),
      refreshRule: "Refreshes twice a day",
      ...(queryError ? { error: queryError } : {}),
      notes: notes(
        quality.repeatedRows > 0 && {
          tone: "info",
          text: `${quality.repeatedRows.toLocaleString("en-US")} employee-month rows appear more than once in the salary file (same employee, same pay month). They are kept as uploaded and add about Rs ${(quality.repeatedGross / 1e6).toFixed(1)}M to gross salary across all months.`,
        },
        netGap.rows > 0 && {
          tone: "info",
          text: `Net salary is taken from the payroll file. In ${netGap.rows.toLocaleString("en-US")} rows it is not equal to gross minus deductions (difference about Rs ${(netGap.amount / 1e6).toFixed(1)}M), so Net here is not exactly Gross − Deductions.`,
        },
        unknownNote(
          countUnknown(filtered, ["payMonth"]),
          filtered.length,
          "salary rows",
          "readable pay month",
        ),
        unknownNote(
          countUnknown(filtered, ["campusName", "regionCode"]),
          filtered.length,
          "salary rows",
          "campus or region",
        ),
      ),
    },
    filterOptions: {
      departments: uniq(allRows.map((r) => r.department)),
      campusNames: uniq(allRows.map((r) => r.campusName)),
      regionCodes: uniq(allRows.map((r) => r.regionCode)),
      employeeTypes: allEmployeeTypes,
      employeeNames: uniq(allRows.map((r) => r.employeeName)),
      payMonths: allMonthsOrdered,
    },
    kpis: {
      totalGrossSalary,
      totalDeduction,
      netSalary,
      highestAvgSalaryCampus: {
        campusName: highestCampus.name,
        avgSalary: highestCampus.avgSalaryPerEmployee,
      },
      highestAvgSalaryDepartment: {
        department: highestDept.name,
        avgSalary: highestDept.avgSalaryPerEmployee,
      },
    },
    prevKpis,
    employeeDetailTotal,
    grossVsNetTrend,
    yearlyGrossVsHc,
    deductionsTrend,
    campusBreakdown,
    departmentBreakdown,
    designationBreakdown,
    employeeTypeBreakdown,
    employeeDetailRows,
  };
}

const loadCachedEmployeeSalaryView = cached(
  "employee-salary-dashboard-view-6",
  async (
    department: string | null,
    campusName: string | null,
    regionCode: string | null,
    employeeType: string | null,
    employeeName: string | null,
    payMonth: string | null,
    projectId: string,
  ): Promise<EmployeeSalaryDashboardData> => {
    const snapshot = await loadCachedEmployeeSalaryRows();
    if (snapshot === null) {
      throw new Error("Employee Salary sample data snapshot returned null");
    }
    return buildEmployeeSalaryDashboardView(
      snapshot.rows,
      {
        department: department ?? undefined,
        campusName: campusName ?? undefined,
        regionCode: regionCode ?? undefined,
        employeeType: (employeeType as EmployeeType) ?? undefined,
        employeeName: employeeName ?? undefined,
        payMonth: payMonth ?? undefined,
      },
      projectId,
      undefined,
      { repeatedRows: snapshot.repeatedRows, repeatedGross: snapshot.repeatedGross },
    );
  },
  { compress: true },
);

export async function getEmployeeSalaryDashboardData(
  filters: EmployeeSalaryFilterParams = {},
): Promise<EmployeeSalaryDashboardData> {
  const isBq = hasBigQueryCredentials();
  const projectId =
    process.env.BIGQUERY_PROJECT_ID ||
    process.env.GCP_PROJECT_ID ||
    DEFAULT_BQ_PROJECT;

  if (!isBq) {
    return buildEmployeeSalaryDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data: sample data credentials are not configured.",
    );
  }

  const cachedData = await loadCachedEmployeeSalaryView(
    opt(filters.department),
    opt(filters.campusName),
    opt(filters.regionCode),
    opt(filters.employeeType),
    opt(filters.employeeName),
    opt(filters.payMonth),
    projectId,
  );

  if (!cachedData) {
    return buildEmployeeSalaryDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data from sample data.",
    );
  }

  return cachedData;
}

