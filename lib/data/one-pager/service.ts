import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { known, UNKNOWN } from "@/lib/unknown";
import { cached } from "@/lib/data-utils";
import type {
  BigQueryDailyRegisterFunnelRow,
  BigQueryDailyRegisterRow,
  BigQueryOnePagerFootfallRow,
  BigQueryStrengthRow,
  BigQueryTotalAdmissionsRow,
  BigQueryTotalSosRow,
  CampusRegisterRow,
  MetricWithComparison,
  OnePagerDailyActivityRecord,
  OnePagerDashboardData,
  OnePagerFilterParams,
} from "./types";

const DEFAULT_BQ_PROJECT = "sample";
const ONE_PAGER_REFERENCE_TODAY = () => new Date().toISOString().slice(0, 10);
const TIER_LABELS: Record<string, string> = {
  CY: "Northstar College Years",
  UMY: "Northstar Upper Middle Years",
  EY: "Northstar Early Years",
  MY: "Northstar Middle Years",
  PY: "Northstar Primary Years",
};

/**
 * Query 1 & 6 (Single Strength Snapshot Series):
 * Pre-aggregated daily strength counts per campus so any opening/closing date window
 * can be resolved in application code without separate sample data queries per date filter.
 */
export const STRENGTH_DAILY_SERIES_QUERY = `
SELECT
  CAST(Uploaded_At AS STRING) AS UploadedDate,
  CampusID,
  ANY_VALUE(CampusName) AS CampusName,
  ANY_VALUE(RegionCode) AS RegionCode,
  COUNT(*) AS StrengthCount
FROM \`sample.Admission_Data.Strength\`
GROUP BY Uploaded_At, CampusID
`;

export const STRENGTH_FIRST_SELECTED_DATE_QUERY = STRENGTH_DAILY_SERIES_QUERY;

/**
 * Query 2: Total_SOS
 * Pre-aggregated by day and TierCode for fast transfer and small cache footprint.
 */
export const TOTAL_SOS_QUERY = `
SELECT
  TierCode,
  CAST(DATE(SOSDate) AS STRING) AS SOSDate,
  COUNT(*) AS Counts
FROM \`sample.Admission_Data.Total_SOS\`
WHERE DATE(SOSDate) >= DATE '2021-01-01'
  AND Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.Admission_Data.Total_SOS\`)
GROUP BY 1, 2
`;

/**
 * Query 3: Daily_Register
 * Sums across all uploads by AddedOn date (no latest-upload-only filter).
 */
export const DAILY_REGISTER_QUERY = `
SELECT
  CampusID,
  ANY_VALUE(CampusName) AS CampusName,
  ANY_VALUE(RegionCode) AS RegionCode,
  ChecklistType,
  CAST(DATE(AddedOn) AS STRING) AS AddedOn,
  SUM(Counts) AS Counts
FROM \`sample.Footfall_and_Daily_Reg_Data.Daily_Register\`
WHERE AddedOn IS NOT NULL
GROUP BY 1, 4, 5
`;

/**
 * Query 4: Daily_Register By Latest Added Date
 */
export const DAILY_REGISTER_LATEST_QUERY = `
WITH calc AS (
  SELECT
    t.CampusID,
    t.CampusName,
    t.RegionCode,
    t.ChecklistType,
    t.Counts,
    t.AddedOn
  FROM \`sample.Footfall_and_Daily_Reg_Data.Daily_Register\` t
  JOIN (
    SELECT CampusID, MAX(AddedOn) AS LatestAddedOn
    FROM \`sample.Footfall_and_Daily_Reg_Data.Daily_Register\`
    GROUP BY CampusID
  ) m
    ON t.CampusID = m.CampusID
   AND t.AddedOn = m.LatestAddedOn
)
SELECT
  CampusID,
  CampusName,
  RegionCode,
  ChecklistType,
  Counts,
  AddedOn,
  CASE WHEN ChecklistType = 'Remaining Target' THEN Counts ELSE 0 END AS Remaining_Target_c,
  CASE WHEN ChecklistType = 'Target Achieved' THEN Counts ELSE 0 END AS Target_Achieved_c
FROM calc
`;

/**
 * Query 5: Total_Admissions
 * Pre-aggregated by day and SourceName for fast transfer and small cache footprint.
 */
export const TOTAL_ADMISSIONS_QUERY = `
SELECT
  SourceName,
  CAST(DATE(AdmissionDateRaw) AS STRING) AS AdmissionDateRaw,
  COUNT(*) AS Counts
FROM \`sample.Admission_Data.Total_Admissions\`
WHERE DATE(AdmissionDateRaw) >= DATE '2021-01-01'
  AND Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.Admission_Data.Total_Admissions\`)
GROUP BY 1, 2
`;

/**
 * Query 6: Strength_last_selected_date
 */
export const STRENGTH_LAST_SELECTED_DATE_QUERY = STRENGTH_DAILY_SERIES_QUERY;

/**
 * Query 7: Daily_Register_Targets_Funnel
 */
export const DAILY_REGISTER_TARGETS_FUNNEL_QUERY = `
WITH calc AS (
  SELECT
    t.CampusID,
    t.CampusName,
    t.RegionCode,
    t.ChecklistType,
    t.Counts
  FROM \`sample.Footfall_and_Daily_Reg_Data.Daily_Register\` t
  JOIN (
    SELECT CampusID, MAX(AddedOn) AS LatestAddedOn
    FROM \`sample.Footfall_and_Daily_Reg_Data.Daily_Register\`
    GROUP BY CampusID
  ) m
    ON t.CampusID = m.CampusID
   AND t.AddedOn = m.LatestAddedOn
),
calc2 AS (
  SELECT
    CampusID,
    CampusName,
    CASE WHEN ChecklistType = 'Remaining Target' THEN Counts ELSE 0 END AS Remaining_Target_c,
    CASE WHEN ChecklistType = 'Target Achieved' THEN Counts ELSE 0 END AS Target_Achieved_c,
    (CASE WHEN ChecklistType = 'Target Achieved' THEN Counts ELSE 0 END) +
    (CASE WHEN ChecklistType = 'Remaining Target' THEN Counts ELSE 0 END) AS Total__c
  FROM calc
)
SELECT 'Total' AS Category, CampusID, CampusName, Total__c AS Value FROM calc2
UNION ALL
SELECT 'Achieved' AS Category, CampusID, CampusName, Target_Achieved_c AS Value FROM calc2
UNION ALL
SELECT 'Remaining' AS Category, CampusID, CampusName, Remaining_Target_c AS Value FROM calc2
`;

/**
 * Query 8: Footfall
 * Pre-aggregated by day and VisitTypeName with recorded-visitors-only rule (Visitors > 0).
 */
export const FOOTFALL_ONE_PAGER_QUERY = `
SELECT
  VisitTypeName,
  CAST(DATE(AddedOn) AS STRING) AS AddedOn,
  SUM(CASE WHEN Visitors > 0 THEN Visitors ELSE 0 END) AS Visitors
FROM \`sample.Footfall_and_Daily_Reg_Data.Footfall\`
WHERE Uploaded_At = (SELECT MAX(Uploaded_At) FROM \`sample.Footfall_and_Daily_Reg_Data.Footfall\`)
GROUP BY 1, 2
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

function addDays(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function diffDaysInclusive(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00Z`).getTime();
  const e = new Date(`${endIso}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1);
}

function buildMetric(
  label: string,
  current: number,
  previous: number,
): MetricWithComparison {
  const deltaCount = current - previous;
  const deltaPct =
    previous === 0
      ? current > 0
        ? 100
        : 0
      : Number((((current - previous) / previous) * 100).toFixed(1));
  return { label, current, previous, deltaCount, deltaPct };
}

function mapChecklistKey(
  checklistType: string,
): keyof OnePagerDailyActivityRecord["registers"] | null {
  const s = checklistType.trim().toLowerCase();
  if (s.includes("walk")) return "walkIns";
  if (s.includes("tour")) return "campusTour";
  if (s.includes("apt") || s.includes("appoint")) return "aptBooked";
  if (s.includes("paid")) return "paidAdm";
  if (s.includes("bill") || s.includes("challan")) return "billGenerated";
  if (s.includes("close")) return "closedAdm";
  return null;
}

const loadCachedOnePagerDataset = cached(
  "one-pager-dataset-v4",
  async () => {
    const bq = await createBigQueryClient();
    const [[r1], [r2], [r3], [r4], [r5], [r7], [r8]] = await Promise.all([
      bq.query({ query: STRENGTH_DAILY_SERIES_QUERY }),
      bq.query({ query: TOTAL_SOS_QUERY }),
      bq.query({ query: DAILY_REGISTER_QUERY }),
      bq.query({ query: DAILY_REGISTER_LATEST_QUERY }),
      bq.query({ query: TOTAL_ADMISSIONS_QUERY }),
      bq.query({ query: DAILY_REGISTER_TARGETS_FUNNEL_QUERY }),
      bq.query({ query: FOOTFALL_ONE_PAGER_QUERY }),
    ]);

    const strengthSeriesRows = r1 ?? [];
    let latestStrengthDate = "";
    for (const row of strengthSeriesRows) {
      const d = unwrapDateValue(
        (row as { UploadedDate?: string; Uploaded_At?: string }).UploadedDate ??
          (row as { Uploaded_At?: string }).Uploaded_At,
      );
      if (d && d > latestStrengthDate) {
        latestStrengthDate = d;
      }
    }

    return {
      latestDataDate: /^\d{4}-\d{2}-\d{2}$/.test(latestStrengthDate)
        ? latestStrengthDate
        : ONE_PAGER_REFERENCE_TODAY(),
      strengthSeriesRows,
      totalSosRows: r2 ?? [],
      dailyRegRows: r3 ?? [],
      dailyRegLatestRows: r4 ?? [],
      totalAdmissionsRows: r5 ?? [],
      dailyRegFunnelRows: r7 ?? [],
      footfallRows: r8 ?? [],
    };
  },
  { compress: true },
);

function sliceStrengthSnapshotForDate(
  strengthSeriesRows: Record<string, unknown>[],
  targetIsoDate: string,
  fallbackToMin: boolean,
): Record<string, unknown>[] {
  if (strengthSeriesRows.length === 0) return [];
  const availableDates = new Set<string>();
  for (const r of strengthSeriesRows) {
    const d = unwrapDateValue(
      (r as { UploadedDate?: string; Uploaded_At?: string }).UploadedDate ??
        (r as { Uploaded_At?: string }).Uploaded_At,
    );
    if (d) availableDates.add(d);
  }
  const sortedDates = [...availableDates].sort();
  if (sortedDates.length === 0) return [];

  let chosenDate = "";
  for (const d of sortedDates) {
    if (d <= targetIsoDate) {
      chosenDate = d;
    } else {
      break;
    }
  }
  if (!chosenDate) {
    chosenDate = fallbackToMin
      ? sortedDates[0]
      : sortedDates[sortedDates.length - 1];
  }

  return strengthSeriesRows.filter((r) => {
    const d = unwrapDateValue(
      (r as { UploadedDate?: string; Uploaded_At?: string }).UploadedDate ??
        (r as { Uploaded_At?: string }).Uploaded_At,
    );
    return d === chosenDate;
  });
}

function buildOnePagerDashboardView(args: {
  projectId: string;
  startDate: string;
  endDate: string;
  includeToday: boolean;
  daysCount: number;
  prevStartDate: string;
  prevEndDate: string;
  strengthStartRows: Record<string, unknown>[];
  totalSosRows: Record<string, unknown>[];
  dailyRegRows: Record<string, unknown>[];
  dailyRegLatestRows: Record<string, unknown>[];
  totalAdmissionsRows: Record<string, unknown>[];
  strengthEndRows: Record<string, unknown>[];
  dailyRegFunnelRows: Record<string, unknown>[];
  footfallRows: Record<string, unknown>[];
  queryError?: string;
}): OnePagerDashboardData {
  const {
    projectId,
    startDate,
    endDate,
    includeToday,
    daysCount,
    prevStartDate,
    prevEndDate,
    strengthStartRows,
    totalSosRows,
    dailyRegRows,
    dailyRegLatestRows,
    totalAdmissionsRows,
    strengthEndRows,
    dailyRegFunnelRows,
    footfallRows,
    queryError,
  } = args;

  // --- Card 1: Footfall (from Query 8) ---
  const typedFootfall =
    footfallRows as unknown as BigQueryOnePagerFootfallRow[];
  const visitTypeMap = new Map<string, { curr: number; prev: number }>();

  for (const r of typedFootfall) {
    const dateIso = unwrapDateValue(r.Date ?? r.AddedOn ?? r.VisitDate);
    const vt =
      String(
        r.VisitTypeName ??
          r.VisitType ??
          r.Visit_Type ??
          r.Purpose ??
          "Walk-in Inquiry",
      ).trim() || "Walk-in Inquiry";
    const rawCount = r.Visitors ?? r.Counts;
    const c = rawCount != null && Number(rawCount) > 0 ? Number(rawCount) : 0;
    const entry = visitTypeMap.get(vt) ?? { curr: 0, prev: 0 };
    if (!dateIso || (dateIso >= startDate && dateIso <= endDate)) {
      entry.curr += c;
    } else if (dateIso >= prevStartDate && dateIso <= prevEndDate) {
      entry.prev += c;
    }
    visitTypeMap.set(vt, entry);
  }

  const byVisitType = [...visitTypeMap.entries()]
    .map(([visitType, { curr, prev }]) => ({
      visitType,
      count: curr,
      prevCount: prev,
      deltaPct:
        prev === 0
          ? curr > 0
            ? 100
            : 0
          : Number((((curr - prev) / prev) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.count - a.count);

  const totalFootfallCurr = byVisitType.reduce((s, r) => s + r.count, 0);
  const totalFootfallPrev = byVisitType.reduce((s, r) => s + r.prevCount, 0);

  // --- Card 2: Daily Registers 6 Mini KPIs (from Query 3) ---
  const typedDailyReg = dailyRegRows as unknown as BigQueryDailyRegisterRow[];
  const regCurr = {
    walkIns: 0,
    campusTour: 0,
    aptBooked: 0,
    paidAdm: 0,
    billGenerated: 0,
    closedAdm: 0,
  };
  const regPrev = { ...regCurr };

  for (const r of typedDailyReg) {
    const ct = String(r.ChecklistType ?? r.Checklist_Type ?? "");
    const key = mapChecklistKey(ct);
    if (!key) continue;
    const dateIso = unwrapDateValue(r.AddedOn ?? r.Date);
    const count = Number(r.Counts ?? 0) || 0;
    if (!dateIso || (dateIso >= startDate && dateIso <= endDate)) {
      regCurr[key] += count;
    } else if (dateIso >= prevStartDate && dateIso <= prevEndDate) {
      regPrev[key] += count;
    }
  }

  const miniKpis = {
    walkIns: buildMetric("Walk-ins", regCurr.walkIns, regPrev.walkIns),
    campusTour: buildMetric(
      "Campus Tour",
      regCurr.campusTour,
      regPrev.campusTour,
    ),
    aptBooked: buildMetric(
      "Apt Booked",
      regCurr.aptBooked,
      regPrev.aptBooked,
    ),
    paidAdm: buildMetric("Paid Adm", regCurr.paidAdm, regPrev.paidAdm),
    billGenerated: buildMetric(
      "Bill Generated",
      regCurr.billGenerated,
      regPrev.billGenerated,
    ),
    closedAdm: buildMetric(
      "Closed Adm",
      regCurr.closedAdm,
      regPrev.closedAdm,
    ),
  };

  // --- Card 2 Campus Table & Card 3 Campus Targets Chart (from Query 4 & Query 7) ---
  const typedLatestReg =
    dailyRegLatestRows as unknown as BigQueryDailyRegisterRow[];
  const typedFunnel =
    dailyRegFunnelRows as unknown as BigQueryDailyRegisterFunnelRow[];

  const campusNameById = new Map<string, { name: string; region: string }>();
  for (const r of typedLatestReg) {
    const cid = String(r.CampusID ?? "").trim();
    const cname = String(
      r.CampusName ?? r.Campus_Name ?? (cid ? `Campus ${cid}` : "Campus"),
    ).trim();
    const reg = known(r.RegionCode);
    if (cid) campusNameById.set(cid, { name: cname, region: reg });
  }

  const targetByCampus = new Map<
    string,
    { region: string; achieved: number; remaining: number; total: number }
  >();

  if (typedFunnel.length > 0) {
    for (const f of typedFunnel) {
      const cid = String(f.CampusID ?? "").trim();
      const info = campusNameById.get(cid);
      const cname =
        String(f.CampusName ?? info?.name ?? `Campus ${cid}`).trim() ||
        "Campus";
      const cur = targetByCampus.get(cname) ?? {
        region: info?.region ?? UNKNOWN,
        achieved: 0,
        remaining: 0,
        total: 0,
      };
      const val = Number(f.Value ?? 0) || 0;
      const cat = String(f.Category ?? "").trim();
      if (cat === "Achieved") cur.achieved += val;
      else if (cat === "Remaining") cur.remaining += val;
      else if (cat === "Total") cur.total += val;
      targetByCampus.set(cname, cur);
    }
  } else {
    for (const r of typedLatestReg) {
      const cid = String(r.CampusID ?? "").trim();
      const cname = String(
        r.CampusName ??
          r.Campus_Name ??
          (cid ? `Campus ${cid}` : "Campus"),
      ).trim();
      const cur = targetByCampus.get(cname) ?? {
        region: known(r.RegionCode),
        achieved: 0,
        remaining: 0,
        total: 0,
      };
      const ach = Number(r.Target_Achieved_c ?? 0) || 0;
      const rem = Number(r.Remaining_Target_c ?? 0) || 0;
      cur.achieved += ach;
      cur.remaining += rem;
      cur.total += ach + rem;
      targetByCampus.set(cname, cur);
    }
  }

  const campusTable: CampusRegisterRow[] = [...targetByCampus.entries()].map(
    ([campusName, v]) => {
      const totalTarget = v.total > 0 ? v.total : v.achieved + v.remaining;
      return {
        campusName,
        region: v.region,
        totalTarget,
        achieved: v.achieved,
        remaining: v.remaining,
        achievementPct: Number(
          ((v.achieved / Math.max(1, totalTarget)) * 100).toFixed(1),
        ),
      };
    },
  );

  const campusTargetsChart = campusTable.map((c) => ({
    campusName: c.campusName,
    shortName: c.campusName
      .replace("TMUC ", "")
      .replace("NSE ", "")
      .replace(" (H-11)", "")
      .replace(" Phase 5", "")
      .replace(" Block 4", ""),
    Target: c.totalTarget,
    Achieved: c.achieved,
    Remaining: c.remaining,
  }));

  // --- Card 4: Admissions (from Query 5: Total_Admissions) ---
  const typedAdmissions =
    totalAdmissionsRows as unknown as BigQueryTotalAdmissionsRow[];
  const admSourceMap = new Map<string, { curr: number; prev: number }>();

  for (const r of typedAdmissions) {
    const dateIso = unwrapDateValue(r.AdmissionDateRaw ?? r.Uploaded_At);
    const source = known(r.SourceName, r.Source, r.AdmissionSource, r.LeadSource, r.Channel);
    const c = Number(r.Counts ?? 1) || 1;
    const entry = admSourceMap.get(source) ?? { curr: 0, prev: 0 };
    if (!dateIso || (dateIso >= startDate && dateIso <= endDate)) {
      entry.curr += c;
    } else if (dateIso >= prevStartDate && dateIso <= prevEndDate) {
      entry.prev += c;
    }
    admSourceMap.set(source, entry);
  }

  const bySource = [...admSourceMap.entries()]
    .map(([source, { curr, prev }]) => ({
      source,
      admissions: curr,
      prevAdmissions: prev,
      deltaPct:
        prev === 0
          ? curr > 0
            ? 100
            : 0
          : Number((((curr - prev) / prev) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.admissions - a.admissions);

  const totalAdmCurr = bySource.reduce((s, r) => s + r.admissions, 0);
  const totalAdmPrev = bySource.reduce((s, r) => s + r.prevAdmissions, 0);

  // Seasonal forecast input: the same window last year and the window right after it last year.
  // (Two points — previous vs current window — can't make a forecast: a straight line through them
  // predicted 0 admissions.)
  const shiftYear = (iso: string) => `${Number(iso.slice(0, 4)) - 1}${iso.slice(4)}`;
  const nextStart = addDays(endDate, 1);
  const nextEnd = addDays(endDate, daysCount);
  let lyCurr = 0;
  let lyNext = 0;
  for (const r of typedAdmissions) {
    const d = unwrapDateValue(r.AdmissionDateRaw ?? r.Uploaded_At);
    if (!d) continue;
    const c = Number(r.Counts ?? 1) || 1;
    if (d >= shiftYear(startDate) && d <= shiftYear(endDate)) lyCurr += c;
    else if (d >= shiftYear(nextStart) && d <= shiftYear(nextEnd)) lyNext += c;
  }
  const admissionsSeasonal = { lastYearSameWindow: lyCurr, lastYearNextWindow: lyNext, nextStart, nextEnd };

  // "Paid Admissions" comes from the admissions system (same as Daily Registration), not the
  // campus-typed Daily_Register sum, which a few campuses inflate by re-typing the same number daily.
  miniKpis.paidAdm = buildMetric("Paid Adm", totalAdmCurr, totalAdmPrev);

  // --- Card 5: Withdrawals (from Query 2: Total_SOS) ---
  const typedSos = totalSosRows as unknown as BigQueryTotalSosRow[];
  const sosTierMap = new Map<string, { curr: number; prev: number }>();

  for (const r of typedSos) {
    const dateIso = unwrapDateValue(r.SOSDate ?? r.Uploaded_At);
    const tierCode =
      String(
        r.TierCode ?? r.Tier_Code ?? r.TierName ?? r.Tier ?? "EY",
      ).trim() || "EY";
    const c = Number(r.Counts ?? 1) || 1;
    const entry = sosTierMap.get(tierCode) ?? { curr: 0, prev: 0 };
    if (!dateIso || (dateIso >= startDate && dateIso <= endDate)) {
      entry.curr += c;
    } else if (dateIso >= prevStartDate && dateIso <= prevEndDate) {
      entry.prev += c;
    }
    sosTierMap.set(tierCode, entry);
  }

  const byTier = [...sosTierMap.entries()]
    .map(([tierCode, { curr, prev }]) => ({
      tierCode,
      tierLabel: TIER_LABELS[tierCode] ?? tierCode,
      withdrawals: curr,
      prevWithdrawals: prev,
      deltaPct:
        prev === 0
          ? curr > 0
            ? 100
            : 0
          : Number((((curr - prev) / prev) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.withdrawals - a.withdrawals);

  const totalWithCurr = byTier.reduce((s, r) => s + r.withdrawals, 0);
  const totalWithPrev = byTier.reduce((s, r) => s + r.prevWithdrawals, 0);

  // --- Card 6: Net Growth, Strength & Growth % (from Query 1 & Query 6) ---
  const typedStrengthStart =
    strengthStartRows as unknown as BigQueryStrengthRow[];
  const typedStrengthEnd =
    strengthEndRows as unknown as BigQueryStrengthRow[];

  const sumStrength = (rows: BigQueryStrengthRow[]) =>
    rows.reduce(
      (s, r) => s + (Number(r.StrengthCount ?? r.Counts ?? 1) || 1),
      0,
    );

  const netGrowthCurr = totalAdmCurr - totalWithCurr;
  const netGrowthPrev = totalAdmPrev - totalWithPrev;

  const openingStrength = sumStrength(typedStrengthStart);
  const closingStrength =
    typedStrengthEnd.length > 0
      ? sumStrength(typedStrengthEnd)
      : openingStrength + netGrowthCurr;

  const absoluteChange = closingStrength - openingStrength;
  const growthPct =
    openingStrength === 0
      ? 0
      : Number(
          (((totalAdmCurr - totalWithCurr) / openingStrength) * 100).toFixed(2),
        );
  const prevGrowthPct =
    openingStrength === 0
      ? 0
      : Number(
          (((totalAdmPrev - totalWithPrev) / openingStrength) * 100).toFixed(2),
        );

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
      selectedRange: {
        startDate,
        endDate,
        includeToday,
        daysCount,
        prevStartDate,
        prevEndDate,
      },
    },
    footfall: {
      summary: buildMetric(
        "Selected Period Footfall",
        totalFootfallCurr,
        totalFootfallPrev,
      ),
      byVisitType,
    },
    dailyRegisters: {
      miniKpis,
      campusTable,
    },
    campusTargetsChart,
    admissions: {
      summary: buildMetric(
        "Selected Period Admissions",
        totalAdmCurr,
        totalAdmPrev,
      ),
      bySource,
      seasonal: admissionsSeasonal,
    },
    withdrawals: {
      summary: buildMetric(
        "Selected Period Withdrawals",
        totalWithCurr,
        totalWithPrev,
      ),
      byTier,
    },
    netGrowthAndStrength: {
      netGrowth: buildMetric("Net Student Growth", netGrowthCurr, netGrowthPrev),
      openingStrength,
      closingStrength,
      absoluteChange,
      admissionsCount: totalAdmCurr,
      sosWithdrawalsCount: totalWithCurr,
      growthPct,
      prevGrowthPct,
      formula: "Growth % = (Admissions - SOS) / Opening Strength",
      note: "Growth % shows the net increase or decrease in student strength after admissions and exits",
    },
  };
}

export async function getOnePagerDashboardData(
  params: OnePagerFilterParams = {},
): Promise<OnePagerDashboardData> {
  const isBq = hasBigQueryCredentials();
  const projectId =
    process.env.BIGQUERY_PROJECT_ID ||
    process.env.GCP_PROJECT_ID ||
    DEFAULT_BQ_PROJECT;

  const dataset = isBq ? await loadCachedOnePagerDataset() : null;
  const latestDataDate =
    dataset?.latestDataDate ?? ONE_PAGER_REFERENCE_TODAY();
  const includeToday = params.includeToday ?? true;
  const maxAvailableDate = includeToday
    ? latestDataDate
    : addDays(latestDataDate, -1);

  const isCustomPreset = params.preset === "custom";
  let endDate =
    isCustomPreset && params.endDate && params.endDate <= maxAvailableDate
      ? params.endDate
      : maxAvailableDate;

  if (!includeToday && endDate === latestDataDate) {
    endDate = addDays(latestDataDate, -1);
  }

  let startDate =
    isCustomPreset && params.startDate
      ? params.startDate
      : `${endDate.slice(0, 7)}-01`;
  if (params.preset === "last7") {
    startDate = addDays(endDate, -6);
  } else if (params.preset === "last30") {
    startDate = addDays(endDate, -29);
  } else if (params.preset === "quarter") {
    const qm = Math.floor((Number(endDate.slice(5, 7)) - 1) / 3) * 3 + 1;
    startDate = `${endDate.slice(0, 4)}-${String(qm).padStart(2, "0")}-01`;
  } else if (params.preset === "ytd") {
    startDate = `${endDate.slice(0, 4)}-01-01`;
  } else if (params.preset === "mtd" || !params.preset) {
    startDate = `${endDate.slice(0, 7)}-01`;
  }

  if (startDate > endDate) {
    startDate = endDate;
  }

  const daysCount = diffDaysInclusive(startDate, endDate);
  const prevEndDate = addDays(startDate, -1);
  const prevStartDate = addDays(prevEndDate, -(daysCount - 1));

  if (!isBq) {
    return buildOnePagerDashboardView({
      projectId,
      startDate,
      endDate,
      includeToday,
      daysCount,
      prevStartDate,
      prevEndDate,
      strengthStartRows: [],
      totalSosRows: [],
      dailyRegRows: [],
      dailyRegLatestRows: [],
      totalAdmissionsRows: [],
      strengthEndRows: [],
      dailyRegFunnelRows: [],
      footfallRows: [],
      queryError:
        "Unable to load live data: sample data credentials are not configured.",
    });
  }

  if (!dataset) {
    return buildOnePagerDashboardView({
      projectId,
      startDate,
      endDate,
      includeToday,
      daysCount,
      prevStartDate,
      prevEndDate,
      strengthStartRows: [],
      totalSosRows: [],
      dailyRegRows: [],
      dailyRegLatestRows: [],
      totalAdmissionsRows: [],
      strengthEndRows: [],
      dailyRegFunnelRows: [],
      footfallRows: [],
      queryError: "Unable to load live data from sample data.",
    });
  }

  const strengthStartRows = sliceStrengthSnapshotForDate(
    dataset.strengthSeriesRows,
    startDate,
    true,
  );
  const strengthEndRows = sliceStrengthSnapshotForDate(
    dataset.strengthSeriesRows,
    endDate,
    false,
  );

  return buildOnePagerDashboardView({
    projectId,
    startDate,
    endDate,
    includeToday,
    daysCount,
    prevStartDate,
    prevEndDate,
    strengthStartRows,
    strengthEndRows,
    totalSosRows: dataset.totalSosRows,
    dailyRegRows: dataset.dailyRegRows,
    dailyRegLatestRows: dataset.dailyRegLatestRows,
    totalAdmissionsRows: dataset.totalAdmissionsRows,
    dailyRegFunnelRows: dataset.dailyRegFunnelRows,
    footfallRows: dataset.footfallRows,
  });
}
