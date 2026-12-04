import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { cached } from "@/lib/data-utils";
import { countUnknown, known, notes, UNKNOWN, unknownNote } from "@/lib/unknown";
import type {
  BigQueryFootfallDailyRegisterRow,
  BigQueryFootfallRow,
  FootfallDailyRecord,
  FootfallDashboardData,
  FootfallFilterParams,
  FootfallShareRow,
} from "./types";

const DEFAULT_BQ_PROJECT = "sample";

/**
 * Query 1: Daily_Register
 */
export const FOOTFALL_DAILY_REGISTER_QUERY = `
SELECT
  CampusID,
  CampusName,
  CampusCityName,
  ProvinceName,
  RegionCode,
  ChecklistType,
  Counts,
  AddedOn
FROM \`sample.Footfall_and_Daily_Reg_Data.Daily_Register\`
WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.Footfall_and_Daily_Reg_Data.Daily_Register\`)
`;

/**
 * Query 2: Footfall
 */
export const FOOTFALL_QUERY = `
SELECT
  CampusID,
  CampusName,
  CampusCityName,
  ProvinceName,
  VisitTypeName,
  Visitors,
  AddedOn
FROM \`sample.Footfall_and_Daily_Reg_Data.Footfall\`
WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.Footfall_and_Daily_Reg_Data.Footfall\`)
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

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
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

function formatDateLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const mon = MONTH_SHORT[d.getUTCMonth()] ?? "Nov";
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${mon} ${day}`;
}

function formatLongDateLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const mon = MONTH_SHORT[d.getUTCMonth()] ?? "Nov";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const yr = d.getUTCFullYear();
  return `${mon} ${day}, ${yr}`;
}

function getWeekdayName(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "Mon";
  return WEEKDAY_NAMES[d.getUTCDay()] ?? "Mon";
}

// Global rule: no guessing a city/province from the campus name (e.g. "Bahria" exists in several cities).
// When the source rows have no city/province, it is shown as "Unknown" so the gap stays visible.
function inferCityAndProvinceFromCampus(_campusName: string): {
  city: string;
  province: string;
} {
  return { city: UNKNOWN, province: UNKNOWN };
}

function normalizeBigQueryFootfallRows(
  dailyRegisterRows: BigQueryFootfallDailyRegisterRow[],
  footfallRows: BigQueryFootfallRow[],
): FootfallDailyRecord[] {
  const campusMetaById = new Map<
    string,
    { campus: string; city: string; province: string }
  >();

  for (const r of dailyRegisterRows) {
    const id = r.CampusID != null ? String(r.CampusID).trim() : "";
    const campusName = String(
      r.CampusName ?? r.Campus_Name ?? r.Campus ?? "",
    ).trim();
    if (!id && !campusName) continue;
    const inferred = inferCityAndProvinceFromCampus(campusName || id);
    const city =
      String(r.CampusCityName ?? r.CityName ?? r.City ?? "").trim() ||
      inferred.city;
    const province =
      String(r.ProvinceName ?? r.Province ?? r.RegionCode ?? "").trim() ||
      inferred.province;
    if (id && !campusMetaById.has(id)) {
      campusMetaById.set(id, {
        campus: campusName || `Campus ${id}`,
        city,
        province,
      });
    }
  }

  const aggregated = new Map<string, FootfallDailyRecord>();

  const addRecord = (
    isoDate: string,
    campus: string,
    city: string,
    province: string,
    visitType: string,
    visitors: number,
    missingVisitorCountRows = 0,
  ) => {
    if (!isoDate || (visitors <= 0 && missingVisitorCountRows <= 0)) return;
    const key = `${isoDate}||${province}||${city}||${campus}||${visitType}`;
    const existing = aggregated.get(key);
    if (existing) {
      existing.visitors += visitors;
      existing.missingVisitorCountRows =
        (existing.missingVisitorCountRows ?? 0) + missingVisitorCountRows;
    } else {
      aggregated.set(key, {
        date: isoDate,
        dateLabel: formatDateLabel(isoDate),
        weekday: getWeekdayName(isoDate),
        province,
        city,
        campus,
        visitType,
        visitors,
        missingVisitorCountRows,
      });
    }
  };

  for (const row of footfallRows) {
    const isoDate =
      unwrapDateValue(row.Date) ||
      unwrapDateValue(row.VisitDate) ||
      unwrapDateValue(row.AddedOn) ||
      unwrapDateValue(row.Uploaded_At);
    if (!isoDate) continue;

    const id = row.CampusID != null ? String(row.CampusID).trim() : "";
    const meta = id ? campusMetaById.get(id) : undefined;
    const rawCampus = String(
      row.CampusName ?? row.Campus_Name ?? row.Campus ?? meta?.campus ?? "",
    ).trim();
    const campus = rawCampus || (id ? `Campus ${id}` : UNKNOWN);
    const inferred = inferCityAndProvinceFromCampus(campus);
    const city =
      String(row.CampusCityName ?? row.CityName ?? row.City ?? "").trim() ||
      meta?.city ||
      inferred.city;
    const province =
      String(
        row.ProvinceName ?? row.Province ?? row.RegionCode ?? "",
      ).trim() ||
      meta?.province ||
      inferred.province;
    const visitType = known(
      row.VisitTypeName,
      row.VisitType,
      row.Visit_Type,
      row.Purpose,
      row.VisitPurpose,
      row.Category,
    );

    const rawCount =
      row.Visitors ?? row.Counts ?? row.NoOfVisitors ?? row.TotalVisitors;
    const hasRecordedCount = rawCount != null && Number(rawCount) > 0;
    const visitors = hasRecordedCount ? Number(rawCount) : 0;
    const missingRow = hasRecordedCount ? 0 : 1;

    addRecord(
      isoDate,
      campus,
      city,
      province,
      visitType,
      visitors,
      missingRow,
    );
  }

  // Fallback to Daily_Register visitor checklist entries if Footfall table returned no rows
  if (aggregated.size === 0 && dailyRegisterRows.length > 0) {
    for (const row of dailyRegisterRows) {
      const checklist = String(
        row.ChecklistType ?? row.Checklist_Type ?? row.VisitType ?? "",
      ).trim();
      if (
        !checklist ||
        checklist === "Remaining Target" ||
        checklist === "Target Achieved"
      ) {
        continue;
      }
      const isoDate =
        unwrapDateValue(row.AddedOn) ||
        unwrapDateValue(row.Date) ||
        unwrapDateValue(row.Uploaded_At);
      if (!isoDate) continue;

      const id = row.CampusID != null ? String(row.CampusID).trim() : "";
      const meta = id ? campusMetaById.get(id) : undefined;
      const campus =
        String(
          row.CampusName ?? row.Campus_Name ?? row.Campus ?? meta?.campus ?? "",
        ).trim() || (id ? `Campus ${id}` : UNKNOWN);
      const inferred = inferCityAndProvinceFromCampus(campus);
      const city =
        String(row.CampusCityName ?? row.CityName ?? row.City ?? "").trim() ||
        meta?.city ||
        inferred.city;
      const province =
        String(
          row.ProvinceName ?? row.Province ?? row.RegionCode ?? "",
        ).trim() ||
        meta?.province ||
        inferred.province;
      const visitors = Number(row.Counts ?? 0);
      addRecord(isoDate, campus, city, province, checklist, visitors);
    }
  }

  return [...aggregated.values()].sort((a, b) => a.date.localeCompare(b.date));
}

const uniq = (xs: string[]) => [...new Set(xs)].sort();

function groupVisitors(
  rows: FootfallDailyRecord[],
  keyFn: (r: FootfallDailyRecord) => string,
): FootfallShareRow[] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = keyFn(r);
    m.set(k, (m.get(k) ?? 0) + r.visitors);
  }
  const total = Math.max(1, rows.reduce((s, r) => s + r.visitors, 0));
  return [...m.entries()]
    .map(([name, visitors]) => ({
      name,
      visitors,
      sharePct: Number(((visitors / total) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.visitors - a.visitors);
}

const loadCachedFootfallRows = cached(
  "footfall-bq-rows-v4",
  async (): Promise<FootfallDailyRecord[]> => {
    const bq = await createBigQueryClient();
    const [[dailyRegRaw], [footfallRaw]] = await Promise.all([
      bq.query({ query: FOOTFALL_DAILY_REGISTER_QUERY }),
      bq.query({ query: FOOTFALL_QUERY }),
    ]);

    return normalizeBigQueryFootfallRows(
      (dailyRegRaw ?? []) as unknown as BigQueryFootfallDailyRegisterRow[],
      (footfallRaw ?? []) as unknown as BigQueryFootfallRow[],
    );
  },
  { compress: true },
);

function buildFootfallDashboardView(
  allRows: FootfallDailyRecord[],
  filters: FootfallFilterParams,
  projectId: string,
  queryError?: string,
): FootfallDashboardData {
  const allDates = uniq(allRows.map((r) => r.date));
  const defaultStart = allDates[0] ?? "";
  const defaultEnd = allDates[allDates.length - 1] ?? "";

  const startDate = filters.startDate || defaultStart;
  const endDate = filters.endDate || defaultEnd;
  const dataUpdatedTill = defaultEnd ? formatLongDateLabel(defaultEnd) : "—";

  const filtered = allRows.filter(
    (r) =>
      (!filters.province || r.province === filters.province) &&
      (!filters.city || r.city === filters.city) &&
      (!filters.campus || r.campus === filters.campus) &&
      (!filters.visitType || r.visitType === filters.visitType) &&
      (!startDate || r.date >= startDate) &&
      (!endDate || r.date <= endDate),
  );

  const missingVisitorCountRows = filtered.reduce(
    (s, r) => s + (r.missingVisitorCountRows ?? 0),
    0,
  );
  const recordedFiltered = filtered.filter((r) => r.visitors > 0);
  const totalVisitors = recordedFiltered.reduce((s, r) => s + r.visitors, 0);

  // Daily trend
  const byDay = new Map<string, { label: string; visitors: number }>();
  for (const r of recordedFiltered) {
    const cur = byDay.get(r.date) ?? { label: r.dateLabel, visitors: 0 };
    cur.visitors += r.visitors;
    byDay.set(r.date, cur);
  }
  const dailyTrend = [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, { label, visitors }]) => ({ date, label, visitors }));

  const activeDaysCount = Math.max(1, dailyTrend.length);
  const avgVisitorsPerDay =
    recordedFiltered.length === 0
      ? 0
      : Math.round(totalVisitors / activeDaysCount);

  const byVisitType = groupVisitors(recordedFiltered, (r) => r.visitType);
  const byCampus = groupVisitors(recordedFiltered, (r) => r.campus);
  const byProvince = groupVisitors(recordedFiltered, (r) => r.province);
  const top10Cities = groupVisitors(recordedFiltered, (r) => r.city).slice(
    0,
    10,
  );

  const orderedWeekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const byWeekday =
    recordedFiltered.length === 0
      ? []
      : orderedWeekdays.map((wd) => {
          const v = recordedFiltered
            .filter((r) => r.weekday === wd)
            .reduce((s, r) => s + r.visitors, 0);
          return {
            weekday: wd,
            visitors: v,
            sharePct:
              totalVisitors === 0
                ? 0
                : Number(((v / totalVisitors) * 100).toFixed(1)),
          };
        });

  const topVisitType = byVisitType[0] ?? { name: "No data", visitors: 0 };
  const topCampus = byCampus[0] ?? { name: "No data", visitors: 0 };

  // Compute real "vs before" baseline from already-fetched rows
  const dimMatched = allRows.filter(
    (r) =>
      r.visitors > 0 &&
      (!filters.province || r.province === filters.province) &&
      (!filters.city || r.city === filters.city) &&
      (!filters.campus || r.campus === filters.campus) &&
      (!filters.visitType || r.visitType === filters.visitType),
  );

  let prevKpis: FootfallDashboardData["prevKpis"];
  if (startDate && endDate) {
    const sMs = new Date(`${startDate}T00:00:00Z`).getTime();
    const eMs = new Date(`${endDate}T00:00:00Z`).getTime();
    const spanDays = Math.max(
      1,
      Math.round((eMs - sMs) / (1000 * 60 * 60 * 24)) + 1,
    );
    const prevEndDate = new Date(sMs - 86400000).toISOString().slice(0, 10);
    const prevStartDate = new Date(sMs - spanDays * 86400000)
      .toISOString()
      .slice(0, 10);

    const prevWindowRows = dimMatched.filter(
      (r) => r.date >= prevStartDate && r.date <= prevEndDate,
    );

    if (startDate > defaultStart && prevWindowRows.length > 0) {
      const prevTotal = prevWindowRows.reduce((s, r) => s + r.visitors, 0);
      const prevDays = Math.max(
        1,
        new Set(prevWindowRows.map((r) => r.date)).size,
      );
      const prevAvg = Math.round(prevTotal / prevDays);
      const prevTopVt = prevWindowRows
        .filter((r) => r.visitType === topVisitType.name)
        .reduce((s, r) => s + r.visitors, 0);
      const prevTopCamp = prevWindowRows
        .filter((r) => r.campus === topCampus.name)
        .reduce((s, r) => s + r.visitors, 0);
      prevKpis = {
        label: `vs prior ${spanDays}d`,
        totalVisitors: prevTotal,
        avgVisitorsPerDay: prevAvg,
        topVisitTypeVisitors: prevTopVt,
        topCampusVisitors: prevTopCamp,
      };
    } else if (dailyTrend.length >= 2) {
      const win = Math.min(30, Math.floor(dailyTrend.length / 2));
      if (win >= 1) {
        const recentDays = dailyTrend.slice(-win);
        const priorDays = dailyTrend.slice(-win * 2, -win);
        const recentSet = new Set(recentDays.map((d) => d.date));
        const priorSet = new Set(priorDays.map((d) => d.date));
        const recentRows = recordedFiltered.filter((r) =>
          recentSet.has(r.date),
        );
        const priorRows = recordedFiltered.filter((r) => priorSet.has(r.date));
        const curTotal = recentDays.reduce((s, d) => s + d.visitors, 0);
        const prvTotal = priorDays.reduce((s, d) => s + d.visitors, 0);
        prevKpis = {
          label:
            win > 1 ? `Latest ${win}d vs prior ${win}d` : "Latest day vs prev day",
          currentVisitors: curTotal,
          currentAvgPerDay: Math.round(curTotal / win),
          currentTopVisitTypeVisitors: recentRows
            .filter((r) => r.visitType === topVisitType.name)
            .reduce((s, r) => s + r.visitors, 0),
          currentTopCampusVisitors: recentRows
            .filter((r) => r.campus === topCampus.name)
            .reduce((s, r) => s + r.visitors, 0),
          totalVisitors: prvTotal,
          avgVisitorsPerDay: Math.round(prvTotal / win),
          topVisitTypeVisitors: priorRows
            .filter((r) => r.visitType === topVisitType.name)
            .reduce((s, r) => s + r.visitors, 0),
          topCampusVisitors: priorRows
            .filter((r) => r.campus === topCampus.name)
            .reduce((s, r) => s + r.visitors, 0),
        };
      }
    }
  }

  const dailyDetailRows = recordedFiltered
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.visitors - a.visitors)
    .slice(0, 80)
    .map((r) => ({
      date: r.dateLabel,
      campus: r.campus,
      city: r.city,
      province: r.province,
      visitType: r.visitType,
      visitors: r.visitors,
    }));

  return {
    meta: {
      mode: "bigquery",
      projectId,
      dataUpdatedTill,
      refreshedAt: new Date().toISOString(),
      refreshRule: "Refreshes twice a day",
      ...(queryError ? { error: queryError } : {}),
      dateRange: { startDate, endDate },
      missingVisitorCountRows,
      notes: notes(
        unknownNote(
          countUnknown(filtered, ["city", "province", "campus"]),
          filtered.length,
          "daily campus footfall entries",
          "city, province or campus",
        ),
      ),
    },
    filterOptions: {
      provinces: uniq(allRows.map((r) => r.province)),
      cities: uniq(allRows.map((r) => r.city)),
      campuses: uniq(allRows.map((r) => r.campus)),
      visitTypes: uniq(allRows.map((r) => r.visitType)),
    },
    kpis: {
      totalVisitors,
      avgVisitorsPerDay,
      topVisitType: {
        name: topVisitType.name,
        visitors: topVisitType.visitors,
      },
      topCampus: {
        name: topCampus.name,
        visitors: topCampus.visitors,
      },
    },
    prevKpis,
    dailyTrend,
    byWeekday,
    byProvince,
    top10Cities,
    byVisitType,
    byCampus,
    dailyDetailRows,
  };
}

export async function getFootfallDashboardData(
  filters: FootfallFilterParams = {},
): Promise<FootfallDashboardData> {
  const isBq = hasBigQueryCredentials();
  const projectId =
    process.env.BIGQUERY_PROJECT_ID ||
    process.env.GCP_PROJECT_ID ||
    DEFAULT_BQ_PROJECT;

  if (!isBq) {
    return buildFootfallDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data: sample data credentials are not configured.",
    );
  }

  const allRows = await loadCachedFootfallRows();

  if (!allRows) {
    return buildFootfallDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data from sample data.",
    );
  }

  return buildFootfallDashboardView(allRows, filters, projectId);
}

