import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { cached, opt } from "@/lib/data-utils";
import { countUnknown, known, notes, unknownNote } from "@/lib/unknown";
import type {
  BigQueryPassedOutRow,
  PassedMonthlyTrendPoint,
  PassedStudentRawRecord,
  PassedStudentsDashboardData,
  PassedStudentsFilterParams,
  RankedShareRow,
} from "./types";

const DEFAULT_BQ_PROJECT = "sample";

/**
 * sample data SQL Query: Passed_out
 * Passed-out student records from `sample.Admission_Data.Passed_out`, LATEST UPLOAD ONLY
 * (a second upload would otherwise double the count), and only the columns the page uses.
 */
export const PASSED_OUT_QUERY = `
SELECT studentId, Student_Name, FirstName, LastName, Brand, RegionCode, TierName, TierCode, cluster_Name,
  Province, City_Name, Campus_Name, Class_Name, Admission_Date_Raw, ActionDate, Uploaded_At
FROM \`sample.Admission_Data.Passed_out\`
WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.Admission_Data.Passed_out\`)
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
    day: "2-digit",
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

function mapBigQueryPassedOutRow(
  raw: BigQueryPassedOutRow,
  idx: number,
): PassedStudentRawRecord {
  const admissionIso = unwrapDateValue(
    raw.Admission_Date_Raw ?? raw.AdmissionDate ?? raw.Admission_Date,
  );
  const passedIso =
    unwrapDateValue(
      raw.ActionDate ??
        raw.PassedDate ??
        raw.Passed_Date ??
        raw.PassOutDate ??
        raw.Pass_Out_Date,
    ) || unwrapDateValue(raw.Uploaded_At);

  let durationYears =
    Number(
      raw.DurationYears ??
        raw.YearsToPassOut ??
        raw.Tenure_Years ??
        (typeof raw.Duration === "number"
          ? raw.Duration
          : typeof raw.Duration === "string"
            ? parseFloat(raw.Duration)
            : NaN),
    ) || 0;

  if (durationYears <= 0 && admissionIso && passedIso) {
    const admMs = new Date(`${admissionIso}T00:00:00Z`).getTime();
    const passMs = new Date(`${passedIso}T00:00:00Z`).getTime();
    if (!Number.isNaN(admMs) && !Number.isNaN(passMs) && passMs >= admMs) {
      durationYears = Number(
        ((passMs - admMs) / (1000 * 60 * 60 * 24 * 365.25)).toFixed(1),
      );
    }
  }
  if (durationYears <= 0) {
    durationYears = 3.5;
  }

  return {
    studentId: String(
      raw.studentId ??
        raw.StudentID ??
        raw.Student_ID ??
        raw.AdmissionNo ??
        `PS-${idx + 1}`,
    ).trim(),
    studentName: String(
      raw.Student_Name ??
        raw.StudentName ??
        raw.FullName ??
        raw.Name ??
        ([raw.FirstName, raw.LastName].filter(Boolean).join(" ").trim() ||
          "Student"),
    ).trim(),
    // global rule: a missing value shows as "Unknown", never a guessed default
    brand: known(raw.Brand, raw.BrandName, raw.Brand_Name),
    region: known(raw.Region, raw.RegionCode, raw.Region_Code),
    tier: known(raw.TierName, raw.Tier, raw.Tier_Name, raw.TierCode),
    cluster: known(raw.cluster_Name, raw.Cluster, raw.ClusterName, raw.Cluster_Name),
    province: known(raw.Province, raw.ProvinceName, raw.Province_Name),
    cityName: known(raw.CityName, raw.City_Name, raw.CampusCityName, raw.Campus_City, raw.City),
    campusName: known(raw.CampusName, raw.Campus_Name, raw.Campus),
    className: known(raw.ClassName, raw.Class_Name, raw.Class, raw.Grade),
    admissionDate: formatReadableDate(admissionIso),
    passedDate: formatReadableDate(passedIso),
    passedDateIso: passedIso || "2026-08-15",
    durationYears,
    durationLabel: `${durationYears.toFixed(1)} yrs`,
  };
}

async function fetchBigQueryPassedOutRows(): Promise<PassedStudentRawRecord[]> {
  const bq = await createBigQueryClient();
  const [rawRows] = await bq.query({ query: PASSED_OUT_QUERY });
  return (rawRows as unknown as BigQueryPassedOutRow[]).map(
    mapBigQueryPassedOutRow,
  );
}

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort();

function buildRankedShare(
  rows: PassedStudentRawRecord[],
  getter: (r: PassedStudentRawRecord) => string,
): RankedShareRow[] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = getter(r);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  const total = Math.max(1, rows.length);
  return [...m.entries()]
    .map(([name, count]) => ({
      name,
      count,
      sharePct: Number(((count / total) * 100).toFixed(2)),
    }))
    .sort((a, b) => b.count - a.count);
}

const loadCachedPassedOutRows = cached(
  "passed-students-bq-rows-2",
  fetchBigQueryPassedOutRows,
  { compress: true }, // ~2.2MB raw: stay inside the 2MB data-cache limit
);

function buildPassedStudentsDashboardView(
  allBqRows: PassedStudentRawRecord[],
  filters: PassedStudentsFilterParams,
  projectId: string,
  queryError?: string,
): PassedStudentsDashboardData {
  const bqDates = uniq(allBqRows.map((r) => r.passedDateIso));
  const startDate = filters.startDate || bqDates[0] || "";
  const endDate = filters.endDate || bqDates[bqDates.length - 1] || "";

  const filteredRows = allBqRows.filter(
    (r) =>
      (!filters.brand || r.brand === filters.brand) &&
      (!filters.tierName || r.tier === filters.tierName) &&
      (!filters.region || r.region === filters.region) &&
      (!filters.cluster || r.cluster === filters.cluster) &&
      (!filters.cityName || r.cityName === filters.cityName) &&
      (!filters.province || r.province === filters.province) &&
      (!filters.campusName || r.campusName === filters.campusName) &&
      (!filters.className || r.className === filters.className) &&
      (!filters.studentName || r.studentName === filters.studentName) &&
      (!startDate || !r.passedDateIso || r.passedDateIso >= startDate) &&
      (!endDate || !r.passedDateIso || r.passedDateIso <= endDate),
  );

  const totalPassedStudents = filteredRows.length;
  const avgYearsToPassOut =
    totalPassedStudents > 0
      ? Number(
          (
            filteredRows.reduce((s, r) => s + r.durationYears, 0) /
            totalPassedStudents
          ).toFixed(1),
        )
      : 0;

  // Compute real "vs before" baseline from already-fetched rows
  const dimMatched = allBqRows.filter(
    (r) =>
      (!filters.brand || r.brand === filters.brand) &&
      (!filters.tierName || r.tier === filters.tierName) &&
      (!filters.region || r.region === filters.region) &&
      (!filters.cluster || r.cluster === filters.cluster) &&
      (!filters.cityName || r.cityName === filters.cityName) &&
      (!filters.province || r.province === filters.province) &&
      (!filters.campusName || r.campusName === filters.campusName) &&
      (!filters.className || r.className === filters.className) &&
      (!filters.studentName || r.studentName === filters.studentName),
  );
  let prevKpis: PassedStudentsDashboardData["prevKpis"];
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
        r.passedDateIso &&
        r.passedDateIso >= prevStart &&
        r.passedDateIso <= prevEnd,
    );
    if (prevRows.length > 0) {
      const pAvg = Number(
        (
          prevRows.reduce((s, r) => s + r.durationYears, 0) / prevRows.length
        ).toFixed(1),
      );
      prevKpis = {
        label: `vs prior ${spanDays}d`,
        totalPassedStudents: prevRows.length,
        avgYearsToPassOut: pAvg,
      };
    }
  }
  if (!prevKpis) {
    const monthBuckets = new Map<
      number,
      { label: string; rows: PassedStudentRawRecord[] }
    >();
    for (const r of dimMatched) {
      const { label, sortKey } = formatMonthLabel(r.passedDateIso);
      if (sortKey <= 0) continue;
      if (endDate && r.passedDateIso > endDate) continue;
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
      const cAvg =
        currB.rows.length > 0
          ? Number(
              (
                currB.rows.reduce((s, r) => s + r.durationYears, 0) /
                currB.rows.length
              ).toFixed(1),
            )
          : 0;
      const pAvg =
        prevB.rows.length > 0
          ? Number(
              (
                prevB.rows.reduce((s, r) => s + r.durationYears, 0) /
                prevB.rows.length
              ).toFixed(1),
            )
          : 0;
      prevKpis = {
        label: `${currB.label} vs ${prevB.label}`,
        currentPassed: currB.rows.length,
        currentAvgYears: cAvg,
        totalPassedStudents: prevB.rows.length,
        avgYearsToPassOut: pAvg,
      };
    }
  }

  // Monthly trend from passedDateIso
  const byMonth = new Map<number, { label: string; passedCount: number }>();
  for (const r of filteredRows) {
    const { label, sortKey } = formatMonthLabel(r.passedDateIso);
    const cur = byMonth.get(sortKey) ?? { label, passedCount: 0 };
    cur.passedCount += 1;
    byMonth.set(sortKey, cur);
  }

  const monthlyTrend: PassedMonthlyTrendPoint[] = [...byMonth.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, { label, passedCount }], idx) => ({
      month: label,
      monthIndex: idx + 1,
      passedCount,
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
      notes: notes(unknownNote(countUnknown(filteredRows, ["brand", "region", "province", "cityName", "campusName", "cluster"]), filteredRows.length, "students", "brand, region, province, city, campus or cluster")),
      dateRange: { startDate, endDate },
    },
    filterOptions: {
      brands: uniq(allBqRows.map((r) => r.brand)),
      tiers: uniq(allBqRows.map((r) => r.tier)),
      regions: uniq(allBqRows.map((r) => r.region)),
      clusters: uniq(allBqRows.map((r) => r.cluster)),
      cities: uniq(allBqRows.map((r) => r.cityName)),
      provinces: uniq(allBqRows.map((r) => r.province)),
      campuses: uniq(allBqRows.map((r) => r.campusName)),
      classes: uniq(allBqRows.map((r) => r.className)),
      students: uniq(allBqRows.map((r) => r.studentName)).slice(0, 300),
    },
    kpis: {
      totalPassedStudents,
      avgYearsToPassOut,
    },
    prevKpis,
    monthlyTrend,
    byBrand: buildRankedShare(filteredRows, (r) => r.brand),
    byRegion: buildRankedShare(filteredRows, (r) => r.region),
    byCluster: buildRankedShare(filteredRows, (r) => r.cluster),
    byCampus: buildRankedShare(filteredRows, (r) => r.campusName).slice(0, 15),
    byCity: buildRankedShare(filteredRows, (r) => r.cityName).slice(0, 15),
    byClassName: buildRankedShare(filteredRows, (r) => r.className).slice(
      0,
      15,
    ),
    byTierName: buildRankedShare(filteredRows, (r) => r.tier),
    byProvince: buildRankedShare(filteredRows, (r) => r.province),
    rawStudentRows: filteredRows
      .slice()
      .sort((a, b) => b.passedDateIso.localeCompare(a.passedDateIso))
      .slice(0, 300),
  };
}

const loadCachedPassedStudentsView = cached(
  "passed-students-dashboard-view-2",
  async (
    brand: string | null,
    tierName: string | null,
    region: string | null,
    cluster: string | null,
    startDate: string | null,
    endDate: string | null,
    cityName: string | null,
    province: string | null,
    campusName: string | null,
    className: string | null,
    studentName: string | null,
    projectId: string,
  ): Promise<PassedStudentsDashboardData> => {
    const allBqRows = await loadCachedPassedOutRows();
    if (allBqRows === null) {
      throw new Error("Passed Students sample data snapshot returned null");
    }
    return buildPassedStudentsDashboardView(
      allBqRows,
      {
        brand: brand ?? undefined,
        tierName: tierName ?? undefined,
        region: region ?? undefined,
        cluster: cluster ?? undefined,
        startDate: startDate ?? undefined,
        endDate: endDate ?? undefined,
        cityName: cityName ?? undefined,
        province: province ?? undefined,
        campusName: campusName ?? undefined,
        className: className ?? undefined,
        studentName: studentName ?? undefined,
      },
      projectId,
    );
  },
);

export async function getPassedStudentsDashboardData(
  filters: PassedStudentsFilterParams = {},
): Promise<PassedStudentsDashboardData> {
  const isBq = hasBigQueryCredentials();
  const projectId =
    process.env.BIGQUERY_PROJECT_ID ||
    process.env.GCP_PROJECT_ID ||
    DEFAULT_BQ_PROJECT;

  if (!isBq) {
    return buildPassedStudentsDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data: sample data credentials are not configured.",
    );
  }

  const cachedData = await loadCachedPassedStudentsView(
    opt(filters.brand),
    opt(filters.tierName),
    opt(filters.region),
    opt(filters.cluster),
    opt(filters.startDate),
    opt(filters.endDate),
    opt(filters.cityName),
    opt(filters.province),
    opt(filters.campusName),
    opt(filters.className),
    opt(filters.studentName),
    projectId,
  );

  if (!cachedData) {
    return buildPassedStudentsDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data from sample data.",
    );
  }

  return cachedData;
}
