import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { cached, opt } from "@/lib/data-utils";
import { countUnknown, known, notes, unknownNote } from "@/lib/unknown";
import type {
  BigQueryVisitingFeedbackRow,
  DailyFeedbackPoint,
  FeedbackCountRow,
  ParentConcernDashboardData,
  ParentConcernFilterParams,
  ParentFeedbackRecord,
} from "./types";

const DEFAULT_BQ_PROJECT = "sample";

/**
 * sample data SQL Query: Visiting_Feedback
 * Fetches the latest snapshot of parent visiting feedback from `sample.Service_Hub.Visiting_Feedback`.
 */
export const VISITING_FEEDBACK_QUERY = `
SELECT *
FROM \`sample.Service_Hub.Visiting_Feedback\`
WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.Service_Hub.Visiting_Feedback\`)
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

function formatShortDayLabel(isoDate: string): string {
  if (!isoDate) return "N/A";
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function normalizeRiskStatus(
  raw?: string | null,
): ParentFeedbackRecord["riskStatus"] {
  const s = (raw || "").trim().toLowerCase();
  if (s === "high") return "High";
  if (s === "low") return "Low";
  if (s === "medium") return "Medium";
  return "Unassigned";
}

function mapBigQueryVisitingFeedbackRow(
  raw: BigQueryVisitingFeedbackRow,
  idx: number,
): ParentFeedbackRecord {
  const dateIso =
    unwrapDateValue(
      raw.AddedOn ??
        raw.Date ??
        raw.FeedbackDate ??
        raw.VisitingDate ??
        raw.CreatedOn ??
        raw.Created_On,
    ) ||
    unwrapDateValue(raw.Uploaded_At) ||
    "2026-11-18";

  return {
    id: String(
      raw.ID ?? raw.FeedbackID ?? raw.TicketID ?? `PC-BQ-${idx + 1}`,
    ).trim(),
    date: dateIso,
    dateLabel: formatShortDayLabel(dateIso),
    remarks:
      String(
        raw.CampusRemarks ??
          raw.Remarks ??
          raw.FeedbackRemarks ??
          raw.Comments ??
          raw.Description ??
          "Parent concern logged",
      ).trim() || "Parent concern logged",
    feedbackType:
      String(
        raw.FeedbackName ??
          raw.FeedbackType ??
          raw.Feedback_Type ??
          raw.Category ??
          "Other",
      ).trim() || "Other",
    // global rule: a missing value shows as "Unknown", never a guessed default
    regionCode: known(raw.RegionCode, raw.Region_Code, raw.Region),
    cluster: known(raw.ClusterName, raw.Cluster_Name, raw.Cluster),
    province: known(raw.ProvinceName, raw.Province_Name, raw.Province),
    city: known(raw.CampusCityName, raw.Campus_City_Name, raw.CityName, raw.City),
    campus: known(raw.CampusName, raw.Campus_Name, raw.Campus),
    riskStatus: normalizeRiskStatus(
      raw.RiskStatus ?? raw.Risk_Status ?? raw.RiskLevel,
    ),
  };
}

async function fetchBigQueryVisitingFeedback(): Promise<
  ParentFeedbackRecord[]
> {
  const bq = await createBigQueryClient();
  const [rawRows] = await bq.query({ query: VISITING_FEEDBACK_QUERY });
  return (rawRows as unknown as BigQueryVisitingFeedbackRow[]).map(
    mapBigQueryVisitingFeedbackRow,
  );
}

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort();

function groupCount(
  rows: ParentFeedbackRecord[],
  keyFn: (r: ParentFeedbackRecord) => string,
): FeedbackCountRow[] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = keyFn(r);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  const total = Math.max(1, rows.length);
  return [...m.entries()]
    .map(([name, count]) => ({
      name,
      count,
      sharePct: Number(((count / total) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.count - a.count);
}

function addDaysIso(isoDate: string, delta: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function buildDailyTrendRange(
  startDate: string,
  endDate: string,
  rows: ParentFeedbackRecord[],
): DailyFeedbackPoint[] {
  const sMs = new Date(`${startDate}T00:00:00Z`).getTime();
  const eMs = new Date(`${endDate}T00:00:00Z`).getTime();
  const daySpan = Math.round((eMs - sMs) / (1000 * 60 * 60 * 24));

  // If range is <= 62 days, emit every calendar day in range
  if (!Number.isNaN(daySpan) && daySpan >= 0 && daySpan <= 62) {
    const points: DailyFeedbackPoint[] = [];
    for (let i = 0; i <= daySpan; i++) {
      const iso = addDaysIso(startDate, i);
      const count = rows.filter((r) => r.date === iso).length;
      points.push({
        date: iso,
        label: formatShortDayLabel(iso),
        count,
      });
    }
    return points;
  }

  // Otherwise group by distinct dates present
  const byDate = new Map<string, number>();
  for (const r of rows) {
    byDate.set(r.date, (byDate.get(r.date) ?? 0) + 1);
  }
  return [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({
      date,
      label: formatShortDayLabel(date),
      count,
    }));
}

const loadCachedVisitingFeedbackRows = cached(
  "parent-concern-bq-rows-2",
  fetchBigQueryVisitingFeedback,
);

function buildParentConcernDashboardView(
  allRows: ParentFeedbackRecord[],
  filters: ParentConcernFilterParams,
  projectId: string,
  queryError?: string,
): ParentConcernDashboardData {
  const sortedDates = uniq(allRows.map((r) => r.date));
  const defaultStart = sortedDates[0] ?? "";
  const defaultEnd = sortedDates[sortedDates.length - 1] ?? "";

  const startDate = filters.startDate || defaultStart;
  const endDate = filters.endDate || defaultEnd;

  const dimensionMatched = allRows.filter(
    (r) =>
      (!filters.regionCode || r.regionCode === filters.regionCode) &&
      (!filters.clusterName || r.cluster === filters.clusterName) &&
      (!filters.provinceName || r.province === filters.provinceName) &&
      (!filters.campusCityName || r.city === filters.campusCityName) &&
      (!filters.campusName || r.campus === filters.campusName) &&
      (!filters.feedbackName || r.feedbackType === filters.feedbackName) &&
      (!filters.riskStatus || r.riskStatus === filters.riskStatus),
  );

  const filtered = dimensionMatched.filter(
    (r) =>
      (!startDate || r.date >= startDate) && (!endDate || r.date <= endDate),
  );

  const dailyTrend =
    startDate && endDate
      ? buildDailyTrendRange(startDate, endDate, filtered)
      : [];

  const totalFeedback = filtered.length;

  // Prior period comparison from sample data data
  let previousFeedback = 0;
  if (startDate && endDate) {
    const sMs = new Date(`${startDate}T00:00:00Z`).getTime();
    const eMs = new Date(`${endDate}T00:00:00Z`).getTime();
    const spanDays = Math.max(
      1,
      Math.round((eMs - sMs) / (1000 * 60 * 60 * 24)) + 1,
    );
    const prevEnd = addDaysIso(startDate, -1);
    const prevStart = addDaysIso(prevEnd, -(spanDays - 1));
    const prevRows = dimensionMatched.filter(
      (r) => r.date >= prevStart && r.date <= prevEnd,
    );
    previousFeedback = prevRows.length;
  }

  const deltaPct =
    previousFeedback === 0
      ? 0
      : Number(
          (((totalFeedback - previousFeedback) / previousFeedback) * 100).toFixed(
            1,
          ),
        );

  const updatedTill = defaultEnd
    ? new Date(`${defaultEnd}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";

  return {
    meta: {
      mode: "bigquery",
      projectId,
      updatedTill,
      refreshedAt: new Date().toISOString(),
      refreshRule: "Refreshes twice a day",
      ...(queryError ? { error: queryError } : {}),
      notes: notes(unknownNote(countUnknown(filtered, ["regionCode", "province", "city", "campus", "cluster"]), filtered.length, "feedback records", "region, province, city, campus or cluster")),
      dateRange: { startDate, endDate },
    },
    filterOptions: {
      regionCodes: uniq(allRows.map((r) => r.regionCode)),
      clusters: uniq(allRows.map((r) => r.cluster)),
      provinces: uniq(allRows.map((r) => r.province)),
      cities: uniq(allRows.map((r) => r.city)),
      campuses: uniq(allRows.map((r) => r.campus)),
      feedbackTypes: uniq(allRows.map((r) => r.feedbackType)),
      riskStatuses: uniq(allRows.map((r) => r.riskStatus)),
    },
    kpi: {
      totalFeedback,
      previousFeedback,
      deltaPct,
    },
    dailyTrend,
    byType: groupCount(filtered, (r) => r.feedbackType),
    byProvince: groupCount(filtered, (r) => r.province),
    byCity: groupCount(filtered, (r) => r.city),
    byRiskStatus: groupCount(filtered, (r) => r.riskStatus),
    byRegion: groupCount(filtered, (r) => r.regionCode),
    byCluster: groupCount(filtered, (r) => r.cluster),
    byCampus: groupCount(filtered, (r) => r.campus),
    feedbackRows: filtered
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date)),
  };
}

const loadCachedParentConcernView = cached(
  "parent-concern-dashboard-view-2",
  async (
    regionCode: string | null,
    clusterName: string | null,
    provinceName: string | null,
    startDate: string | null,
    endDate: string | null,
    campusCityName: string | null,
    campusName: string | null,
    feedbackName: string | null,
    riskStatus: string | null,
    projectId: string,
  ): Promise<ParentConcernDashboardData> => {
    const allRows = await loadCachedVisitingFeedbackRows();
    if (allRows === null) {
      throw new Error("Parent Concern sample data snapshot returned null");
    }
    return buildParentConcernDashboardView(
      allRows,
      {
        regionCode: regionCode ?? undefined,
        clusterName: clusterName ?? undefined,
        provinceName: provinceName ?? undefined,
        startDate: startDate ?? undefined,
        endDate: endDate ?? undefined,
        campusCityName: campusCityName ?? undefined,
        campusName: campusName ?? undefined,
        feedbackName: feedbackName ?? undefined,
        riskStatus: riskStatus ?? undefined,
      },
      projectId,
    );
  },
);

export async function getParentConcernDashboardData(
  filters: ParentConcernFilterParams = {},
): Promise<ParentConcernDashboardData> {
  const isBq = hasBigQueryCredentials();
  const projectId =
    process.env.BIGQUERY_PROJECT_ID ||
    process.env.GCP_PROJECT_ID ||
    DEFAULT_BQ_PROJECT;

  if (!isBq) {
    return buildParentConcernDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data: sample data credentials are not configured.",
    );
  }

  const cachedData = await loadCachedParentConcernView(
    opt(filters.regionCode),
    opt(filters.clusterName),
    opt(filters.provinceName),
    opt(filters.startDate),
    opt(filters.endDate),
    opt(filters.campusCityName),
    opt(filters.campusName),
    opt(filters.feedbackName),
    opt(filters.riskStatus),
    projectId,
  );

  if (!cachedData) {
    return buildParentConcernDashboardView(
      [],
      filters,
      projectId,
      "Unable to load live data from sample data.",
    );
  }

  return cachedData;
}
