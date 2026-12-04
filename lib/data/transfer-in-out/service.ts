import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { cached, opt } from "@/lib/data-utils";
import { countUnknown, known, notes, unknownNote } from "@/lib/unknown";
import type {
  BigQueryTransferInOutRow,
  CampusTransferRow,
  CityTransferRow,
  MonthlyTransferPoint,
  ProvincePivotNode,
  StudentTransferRecord,
  TransferFilterParams,
  TransferInOutDashboardData,
  TransferInOutPair,
} from "./types";

const DEFAULT_BQ_PROJECT = "sample";

/**
 * sample data SQL Query: Transfer_In_Out_test
 * Fetches latest snapshot from `sample.Admission_Data.Transfer_In_Out`
 * with computed Campus, NetFlow, City, Province, Grade, Section, RegionCode, and Branch context per row.
 */
export const TRANSFER_IN_OUT_TEST_QUERY = `
SELECT
  *,

  -- Campus context per row
  CASE WHEN InOut = 'IN'  THEN ToCampusName
       WHEN InOut = 'OUT' THEN FromCampusName
  END AS Campus,

  -- Net direction flag (for scorecards)
  CASE WHEN InOut = 'IN'  THEN 1
       WHEN InOut = 'OUT' THEN -1
       ELSE 0
  END AS NetFlow,
  CASE WHEN InOut = 'IN'  THEN ToCampusCityName
       WHEN InOut = 'OUT' THEN FromCampusCityName
  END AS City,
  CASE WHEN InOut = 'IN'  THEN ToProvinceName
       WHEN InOut = 'OUT' THEN FromProvinceName
  END AS Province,

  CASE WHEN InOut = 'IN'  THEN GradeTo
       WHEN InOut = 'OUT' THEN GradeFrom
  END AS Grade,

  CASE WHEN InOut = 'IN'  THEN SectionTo
       WHEN InOut = 'OUT' THEN SectionFrom
  END AS Section,
  CASE WHEN InOut = 'IN'  THEN ToRegionCode
       WHEN InOut = 'OUT' THEN FromRegionCode
  END AS RegionCode,
  CASE WHEN InOut = 'IN'  THEN BranchTo
       WHEN InOut = 'OUT' THEN BranchFrom
  END AS Branch

FROM \`sample.Admission_Data.Transfer_In_Out\` WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.Admission_Data.Transfer_In_Out\`)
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

function formatReadableDate(isoDate: string): string {
  if (!isoDate) return "N/A";
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatMonthLabel(isoDate: string): {
  label: string;
  sortKey: number;
} {
  if (!isoDate) return { label: "Unknown", sortKey: 0 };
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return { label: isoDate, sortKey: 0 };
  const label = d.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const sortKey = d.getUTCFullYear() * 100 + (d.getUTCMonth() + 1);
  return { label, sortKey };
}

interface NormalizedTransferBqRow {
  studentId: string;
  fullName: string;
  oldAdmissionNo: string;
  newAdmissionNo: string;
  inOut: "IN" | "OUT";
  netFlow: number;
  campus: string;
  city: string;
  province: string;
  grade: string;
  section: string;
  regionCode: string;
  branch: string;
  fromCampus: string;
  toCampus: string;
  fromCity: string;
  toCity: string;
  createdDateIso: string;
  createdOnLabel: string;
  createdBy: string;
}

function mapBigQueryTransferRow(
  raw: BigQueryTransferInOutRow,
  idx: number,
): NormalizedTransferBqRow {
  const inOutRaw = String(raw.InOut ?? "IN").trim().toUpperCase();
  const inOut: "IN" | "OUT" = inOutRaw === "OUT" ? "OUT" : "IN";
  const netFlow =
    raw.NetFlow !== undefined && raw.NetFlow !== null
      ? Number(raw.NetFlow)
      : inOut === "IN"
        ? 1
        : -1;

  // global rule: a missing value shows as "Unknown", never a guessed default
  const fromCampus = known(raw.FromCampusName);
  const toCampus = known(raw.ToCampusName);
  const fromCity = known(raw.FromCampusCityName);
  const toCity = known(raw.ToCampusCityName);

  const campus = known(raw.Campus, inOut === "IN" ? toCampus : fromCampus);
  const city = known(raw.City, inOut === "IN" ? toCity : fromCity);
  const province = known(raw.Province, inOut === "IN" ? raw.ToProvinceName : raw.FromProvinceName);
  const regionCode = known(raw.RegionCode, inOut === "IN" ? raw.ToRegionCode : raw.FromRegionCode);
  const branch = known(raw.Branch, inOut === "IN" ? raw.BranchTo : raw.BranchFrom);

  const grade = String(
    raw.Grade ?? (inOut === "IN" ? raw.GradeTo : raw.GradeFrom) ?? "",
  ).trim();
  const section = String(
    raw.Section ?? (inOut === "IN" ? raw.SectionTo : raw.SectionFrom) ?? "",
  ).trim();

  const createdDateIso =
    unwrapDateValue(
      raw.Createdon ?? raw.CreatedOn ?? raw.Created_On ?? raw.TransferDate,
    ) || unwrapDateValue(raw.Uploaded_At);

  const combinedName = [raw.FirstName, raw.LastName]
    .filter(Boolean)
    .map((s) => String(s).trim())
    .join(" ")
    .trim();

  return {
    studentId:
      String(raw.StudentID ?? raw.Student_ID ?? `TR-${idx + 1}`).trim(),
    fullName:
      String(
        raw.FullName ??
          raw.Full_Name ??
          raw.StudentName ??
          (combinedName || "Student"),
      ).trim(),
    oldAdmissionNo: String(
      raw.OldAdmissionNo ?? raw.Old_Admission_No ?? raw.AdmissionNoFrom ?? "-",
    ).trim(),
    newAdmissionNo: String(
      raw.NewAdmissionNo ?? raw.New_Admission_No ?? raw.AdmissionNoTo ?? "-",
    ).trim(),
    inOut,
    netFlow,
    campus,
    city,
    province,
    grade,
    section,
    regionCode,
    branch,
    fromCampus,
    toCampus,
    fromCity,
    toCity,
    createdDateIso,
    createdOnLabel: formatReadableDate(createdDateIso),
    createdBy: String(raw.CreatedBy ?? raw.Created_By ?? "System").trim(),
  };
}

async function fetchBigQueryTransferRows(): Promise<NormalizedTransferBqRow[]> {
  const bq = await createBigQueryClient();
  const [rawRows] = await bq.query({ query: TRANSFER_IN_OUT_TEST_QUERY });
  return (rawRows as unknown as BigQueryTransferInOutRow[]).map(
    mapBigQueryTransferRow,
  );
}

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort();

function buildPairsFromBqRows(
  rows: NormalizedTransferBqRow[],
  keyFn: (r: NormalizedTransferBqRow) => string,
): TransferInOutPair[] {
  const m = new Map<string, { studentsIn: number; studentsOut: number }>();
  for (const r of rows) {
    const k = keyFn(r);
    const cur = m.get(k) ?? { studentsIn: 0, studentsOut: 0 };
    if (r.inOut === "IN") cur.studentsIn += 1;
    else cur.studentsOut += 1;
    m.set(k, cur);
  }
  return [...m.entries()]
    .map(([name, { studentsIn, studentsOut }]) => ({
      name,
      studentsIn,
      studentsOut,
      netFlow: studentsIn - studentsOut,
    }))
    .sort((a, b) => b.studentsIn - a.studentsIn);
}

function buildPivotHierarchy(campuses: CampusTransferRow[]): {
  provinces: ProvincePivotNode[];
  grandTotal: { studentsIn: number; studentsOut: number; netFlow: number };
} {
  const byProv = new Map<string, CampusTransferRow[]>();
  for (const c of campuses) {
    byProv.set(c.province, [...(byProv.get(c.province) ?? []), c]);
  }

  const provinces: ProvincePivotNode[] = [...byProv.entries()]
    .map(([province, provCampuses]) => {
      const byCity = new Map<string, CampusTransferRow[]>();
      for (const c of provCampuses) {
        byCity.set(c.city, [...(byCity.get(c.city) ?? []), c]);
      }

      const cities = [...byCity.entries()]
        .map(([city, cityCampuses]) => {
          const studentsIn = cityCampuses.reduce((s, x) => s + x.studentsIn, 0);
          const studentsOut = cityCampuses.reduce(
            (s, x) => s + x.studentsOut,
            0,
          );
          return {
            city,
            studentsIn,
            studentsOut,
            netFlow: studentsIn - studentsOut,
            campuses: cityCampuses
              .map((x) => ({
                campus: x.campus,
                studentsIn: x.studentsIn,
                studentsOut: x.studentsOut,
                netFlow: x.netFlow,
              }))
              .sort((a, b) => b.studentsIn - a.studentsIn),
          };
        })
        .sort((a, b) => b.studentsIn - a.studentsIn);

      const studentsIn = cities.reduce((s, x) => s + x.studentsIn, 0);
      const studentsOut = cities.reduce((s, x) => s + x.studentsOut, 0);

      return {
        province,
        studentsIn,
        studentsOut,
        netFlow: studentsIn - studentsOut,
        cities,
      };
    })
    .sort((a, b) => b.studentsIn - a.studentsIn);

  const gtIn = provinces.reduce((s, p) => s + p.studentsIn, 0);
  const gtOut = provinces.reduce((s, p) => s + p.studentsOut, 0);

  return {
    provinces,
    grandTotal: {
      studentsIn: gtIn,
      studentsOut: gtOut,
      netFlow: gtIn - gtOut,
    },
  };
}

const loadCachedTransferRows = cached(
  "transfer-in-out-bq-rows-2",
  fetchBigQueryTransferRows,
);

function buildTransferInOutDashboardView(
  allBqRows: NormalizedTransferBqRow[],
  filters: TransferFilterParams,
  projectId: string,
  queryError?: string,
): TransferInOutDashboardData {
  const bqDates = uniq(allBqRows.map((r) => r.createdDateIso));
  const startDate = filters.startDate || bqDates[0] || "";
  const endDate = filters.endDate || bqDates[bqDates.length - 1] || "";

  const filteredRows = allBqRows.filter(
    (r) =>
      (!filters.region || r.regionCode === filters.region) &&
      (!filters.province || r.province === filters.province) &&
      (!filters.city || r.city === filters.city) &&
      (!filters.campus || r.campus === filters.campus) &&
      (!startDate || !r.createdDateIso || r.createdDateIso >= startDate) &&
      (!endDate || !r.createdDateIso || r.createdDateIso <= endDate),
  );

  const studentsIn = filteredRows.filter((r) => r.inOut === "IN").length;
  const studentsOut = filteredRows.filter((r) => r.inOut === "OUT").length;
  const totalTransfers = studentsIn + studentsOut;
  const netFlow = filteredRows.reduce((s, r) => s + r.netFlow, 0);

  // Compute real "vs before" baseline from already-fetched rows
  const dimMatched = allBqRows.filter(
    (r) =>
      (!filters.region || r.regionCode === filters.region) &&
      (!filters.province || r.province === filters.province) &&
      (!filters.city || r.city === filters.city) &&
      (!filters.campus || r.campus === filters.campus),
  );
  let prevKpis: TransferInOutDashboardData["prevKpis"];
  if (startDate && endDate && startDate > (bqDates[0] ?? "")) {
    const sMs = new Date(`${startDate}T00:00:00Z`).getTime();
    const eMs = new Date(`${endDate}T00:00:00Z`).getTime();
    const spanDays = Math.max(
      1,
      Math.round((eMs - sMs) / (1000 * 60 * 60 * 24)) + 1,
    );
    const prevEnd = new Date(sMs - 86400000).toISOString().slice(0, 10);
    const prevStart = new Date(sMs - spanDays * 86400000)
      .toISOString()
      .slice(0, 10);
    const prevRows = dimMatched.filter(
      (r) =>
        r.createdDateIso &&
        r.createdDateIso >= prevStart &&
        r.createdDateIso <= prevEnd,
    );
    if (prevRows.length > 0) {
      const pIn = prevRows.filter((r) => r.inOut === "IN").length;
      const pOut = prevRows.filter((r) => r.inOut === "OUT").length;
      prevKpis = {
        label: `vs prior ${spanDays}d`,
        totalTransfers: pIn + pOut,
        studentsIn: pIn,
        studentsOut: pOut,
        netFlow: pIn - pOut,
      };
    }
  }
  if (!prevKpis) {
    const monthBuckets = new Map<
      number,
      { label: string; rows: NormalizedTransferBqRow[] }
    >();
    for (const r of filteredRows) {
      const { label, sortKey } = formatMonthLabel(r.createdDateIso);
      if (sortKey <= 0) continue;
      const cur = monthBuckets.get(sortKey) ?? { label, rows: [] };
      cur.rows.push(r);
      monthBuckets.set(sortKey, cur);
    }
    const sortedBuckets = [...monthBuckets.entries()].sort(
      (a, b) => a[0] - b[0],
    );
    if (sortedBuckets.length >= 2) {
      const [, currB] = sortedBuckets[sortedBuckets.length - 1];
      const [, prevB] = sortedBuckets[sortedBuckets.length - 2];
      const cIn = currB.rows.filter((r) => r.inOut === "IN").length;
      const cOut = currB.rows.filter((r) => r.inOut === "OUT").length;
      const pIn = prevB.rows.filter((r) => r.inOut === "IN").length;
      const pOut = prevB.rows.filter((r) => r.inOut === "OUT").length;
      prevKpis = {
        label: `${currB.label} vs ${prevB.label}`,
        currentTotal: cIn + cOut,
        currentIn: cIn,
        currentOut: cOut,
        currentNet: cIn - cOut,
        totalTransfers: pIn + pOut,
        studentsIn: pIn,
        studentsOut: pOut,
        netFlow: pIn - pOut,
      };
    }
  }

  // Monthly trend from CreatedOn
  const byMonth = new Map<number, { label: string; totalTransfers: number }>();
  for (const r of filteredRows) {
    const { label, sortKey } = formatMonthLabel(r.createdDateIso);
    const cur = byMonth.get(sortKey) ?? { label, totalTransfers: 0 };
    cur.totalTransfers += 1;
    byMonth.set(sortKey, cur);
  }
  const monthlyTransfers: MonthlyTransferPoint[] = [...byMonth.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, { label, totalTransfers: count }], idx) => ({
      month: label,
      monthIndex: idx + 1,
      totalTransfers: count,
    }));

  const byBranch = buildPairsFromBqRows(filteredRows, (r) => r.branch);
  const byRegion = buildPairsFromBqRows(filteredRows, (r) => r.regionCode);
  const byProvince = buildPairsFromBqRows(filteredRows, (r) => r.province);

  // Group by Campus
  const campusMap = new Map<
    string,
    {
      brand: string;
      region: string;
      province: string;
      city: string;
      studentsIn: number;
      studentsOut: number;
    }
  >();
  for (const r of filteredRows) {
    const cur = campusMap.get(r.campus) ?? {
      brand: r.branch,
      region: r.regionCode,
      province: r.province,
      city: r.city,
      studentsIn: 0,
      studentsOut: 0,
    };
    if (r.inOut === "IN") cur.studentsIn += 1;
    else cur.studentsOut += 1;
    campusMap.set(r.campus, cur);
  }

  const byCampus: CampusTransferRow[] = [...campusMap.entries()]
    .map(([campus, info]) => ({
      campus,
      ...info,
      netFlow: info.studentsIn - info.studentsOut,
    }))
    .sort((a, b) => b.studentsIn - a.studentsIn);

  // Group by City
  const cityMap = new Map<
    string,
    {
      province: string;
      region: string;
      studentsIn: number;
      studentsOut: number;
    }
  >();
  for (const r of filteredRows) {
    const cur = cityMap.get(r.city) ?? {
      province: r.province,
      region: r.regionCode,
      studentsIn: 0,
      studentsOut: 0,
    };
    if (r.inOut === "IN") cur.studentsIn += 1;
    else cur.studentsOut += 1;
    cityMap.set(r.city, cur);
  }

  const byCity: CityTransferRow[] = [...cityMap.entries()]
    .map(([city, info]) => ({
      city,
      ...info,
      netFlow: info.studentsIn - info.studentsOut,
    }))
    .sort((a, b) => b.studentsIn - a.studentsIn);

  const pivotHierarchy = buildPivotHierarchy(byCampus);

  // Summary table rows sorted newest first
  const transferSummaryRows: StudentTransferRecord[] = filteredRows
    .slice()
    .sort((a, b) => b.createdDateIso.localeCompare(a.createdDateIso))
    .slice(0, 200)
    .map((r) => ({
      studentId: r.studentId,
      fullName: r.fullName,
      oldAdmissionNo: r.oldAdmissionNo,
      newAdmissionNo: r.newAdmissionNo,
      fromCampus: r.fromCampus,
      toCampus: r.toCampus,
      fromCity: r.fromCity,
      toCity: r.toCity,
      province: r.province,
      region: r.regionCode,
      brand: r.branch,
      grade: r.grade,
      section: r.section,
      inOut: r.inOut,
      netFlow: r.netFlow,
      createdOn: r.createdOnLabel,
      createdDateIso: r.createdDateIso,
      createdBy: r.createdBy,
    }));

  return {
    meta: {
      mode: "bigquery",
      projectId,
      dataUpdatedTill: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      refreshedAt: new Date().toISOString(),
      refreshRule: "Refreshes twice a day",
      ...(queryError ? { error: queryError } : {}),
      notes: notes(unknownNote(countUnknown(filteredRows, ["regionCode", "province", "city", "campus", "branch"]), filteredRows.length, "transfers", "region, province, city, campus or brand")),
      dateRange: { startDate, endDate },
    },
    filterOptions: {
      regions: uniq(allBqRows.map((r) => r.regionCode)),
      provinces: uniq(allBqRows.map((r) => r.province)),
      cities: uniq(allBqRows.map((r) => r.city)),
      campuses: uniq(allBqRows.map((r) => r.campus)),
    },
    kpis: {
      totalTransfers,
      studentsIn,
      studentsOut,
      netFlow,
    },
    prevKpis,
    monthlyTransfers,
    byBranch,
    byRegion,
    byCampus,
    byCity,
    byProvince,
    pivotHierarchy,
    transferSummaryRows,
  };
}

const loadCachedTransferInOutView = cached(
  "transfer-in-out-dashboard-view-2",
  async (
    startDate: string | null,
    endDate: string | null,
    region: string | null,
    province: string | null,
    city: string | null,
    campus: string | null,
    projectId: string,
  ): Promise<TransferInOutDashboardData> => {
    const allBqRows = await loadCachedTransferRows();
    if (allBqRows === null) {
      throw new Error("Transfer In & Out sample data snapshot returned null");
    }
    return buildTransferInOutDashboardView(
      allBqRows,
      {
        startDate: startDate ?? undefined,
        endDate: endDate ?? undefined,
        region: region ?? undefined,
        province: province ?? undefined,
        city: city ?? undefined,
        campus: campus ?? undefined,
      },
      projectId,
    );
  },
);

export async function getTransferInOutDashboardData(
  filters: TransferFilterParams = {},
): Promise<TransferInOutDashboardData> {
  const isBq = hasBigQueryCredentials();
  const projectId =
    process.env.BIGQUERY_PROJECT_ID ||
    process.env.GCP_PROJECT_ID ||
    DEFAULT_BQ_PROJECT;

  if (!isBq) {
    return buildTransferInOutDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data: sample data credentials are not configured.",
    );
  }

  const cachedData = await loadCachedTransferInOutView(
    opt(filters.startDate),
    opt(filters.endDate),
    opt(filters.region),
    opt(filters.province),
    opt(filters.city),
    opt(filters.campus),
    projectId,
  );

  if (!cachedData) {
    return buildTransferInOutDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data from sample data.",
    );
  }

  return cachedData;
}
