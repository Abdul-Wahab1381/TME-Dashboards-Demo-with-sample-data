import "server-only";
import { mockBigQuery } from "@/lib/sample/mock-client";
import { cached } from "@/lib/data-utils";
import { known, UNKNOWN } from "@/lib/unknown";
import type {
  InvoiceStatus,
  RecoveryDashboardData,
  RecoveryFilterParams,
  RecoveryStudentSummaryRow,
} from "./types";

const DEFAULT_BQ_PROJECT = "sample";

const RECOVERY_BASE_CTE = `
WITH tickets AS (
  SELECT
    SAFE_CAST(BranchCode AS INT64) AS BranchCode,
    ANY_VALUE(RegionCode) AS RegionCode
  FROM \`sample.Service_Hub.Tickets\`
  WHERE BranchCode IS NOT NULL
  GROUP BY 1
),
detailed_latest AS (
  SELECT
    Invoice_Number,
    Admission_Number,
    Name,
    Subsidiary,
    BranchCode,
    Campus,
    Class,
    Period,
    Date,
    Applying_Transaction,
    Status,
    Item,
    Amount,
    Overdue_Balance,
    Uploaded_At
  FROM \`sample.Invoices_Recovery_Data.Invoices_Detailed_Data\`
  WHERE COALESCE(Period, Date) >= DATE '2025-01-01'
    AND COALESCE(Period, Date) <= DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY)
  QUALIFY Uploaded_At = MAX(Uploaded_At) OVER (PARTITION BY Invoice_Number)
),
old_latest AS (
  SELECT
    CAST(Inv_Doc AS STRING) AS Invoice_Number,
    Student_Admission_Number AS Admission_Number,
    Student_Name AS Name,
    Subsidiary,
    SAFE_CAST(Campus_Branch_Code AS INT64) AS BranchCode,
    Campus,
    Class,
    Inv_Creation_Date AS Period,
    Inv_Creation_Date AS Date,
    CAST(NULL AS STRING) AS Applying_Transaction,
    Inv_Status AS Status,
    Item_Name AS Item,
    Item_Amount AS Amount,
    CAST(NULL AS FLOAT64) AS Overdue_Balance,
    Uploaded_At
  FROM \`sample.Invoices_Recovery_Data.Invoices_Detailed_Old_Structure_Data\`
  WHERE Inv_Creation_Date >= DATE '2025-01-01'
    AND Inv_Creation_Date <= DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY)
  QUALIFY Uploaded_At = MAX(Uploaded_At) OVER (PARTITION BY Inv_Doc)
),
combined AS (
  SELECT * FROM detailed_latest
  UNION ALL
  SELECT o.*
  FROM old_latest o
  LEFT JOIN (SELECT DISTINCT Invoice_Number FROM detailed_latest) d
    ON o.Invoice_Number = d.Invoice_Number
  WHERE d.Invoice_Number IS NULL
)
`;

/*
  Shared per-row labels. Missing values show as "Unknown" (global rule) instead of made-up defaults
  such as "Paid In Full", "Bank Challan Settlement" or "Monthly Tuition Fee".
*/
const CP = `COALESCE(NULLIF(TRIM(c.Campus), ''), CASE WHEN c.BranchCode IS NOT NULL THEN CONCAT('Campus ', CAST(c.BranchCode AS STRING)) ELSE 'Unknown' END)`;
const RG = `COALESCE(NULLIF(TRIM(t.RegionCode), ''), 'Unknown')`;
const CL = `COALESCE(NULLIF(TRIM(c.Class), ''), 'Unknown')`;
const SUB = `COALESCE(NULLIF(TRIM(c.Subsidiary), ''), 'Unknown')`;
const ST = `COALESCE(NULLIF(TRIM(c.Status), ''), 'Unknown')`;
const TX = `COALESCE(NULLIF(TRIM(c.Applying_Transaction), ''), 'Unknown')`;
const IT = `COALESCE(NULLIF(TRIM(c.Item), ''), 'Unknown')`;
const PD = `COALESCE(c.Period, c.Date)`;

/**
 * Query 1: Invoice-level rollup grouped by Campus, RegionCode, Class, Subsidiary, Period, Status, and Applying_Transaction.
 * Each invoice is first reduced to ONE row (ANY_VALUE for its labels, as Open Invoices does), then grouped,
 * so an invoice whose lines carry different transactions/periods is never counted in several groups.
 */
export const RECOVERY_INVOICE_ROLLUP_QUERY = `
${RECOVERY_BASE_CTE},
inv AS (
  SELECT
    c.Invoice_Number,
    ANY_VALUE(${CP}) AS cp,
    ANY_VALUE(${RG}) AS r,
    ANY_VALUE(${CL}) AS cl,
    ANY_VALUE(${SUB}) AS sub,
    MIN(${PD}) AS pd,
    ANY_VALUE(${ST}) AS st,
    ANY_VALUE(${TX}) AS tx,
    SUM(GREATEST(0, ROUND(COALESCE(c.Amount, 0)))) AS b,
    SUM(CASE WHEN c.Amount <= 2000 AND c.Amount > 0 THEN ROUND(c.Amount) ELSE 0 END) AS f
  FROM combined c
  LEFT JOIN tickets t
    ON c.BranchCode = t.BranchCode
  GROUP BY 1
)
SELECT
  cp, r, cl, sub,
  FORMAT_DATE('%b %Y', pd) AS p,
  EXTRACT(YEAR FROM pd) * 100 + EXTRACT(MONTH FROM pd) AS ps,
  st, tx,
  COUNT(*) AS n,
  SUM(b) AS b,
  SUM(f) AS f
FROM inv
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8
`;

/**
 * Query 2: Item-level rollup grouped by Campus, RegionCode, Class, Subsidiary, Period, Status, and Item.
 * Each (invoice, item) pair is first reduced to ONE row, so "n" = invoices that contain the item, counted once.
 */
export const RECOVERY_ITEM_ROLLUP_QUERY = `
${RECOVERY_BASE_CTE},
inv_item AS (
  SELECT
    c.Invoice_Number,
    ${IT} AS it,
    ANY_VALUE(${CP}) AS cp,
    ANY_VALUE(${RG}) AS r,
    ANY_VALUE(${CL}) AS cl,
    ANY_VALUE(${SUB}) AS sub,
    MIN(${PD}) AS pd,
    ANY_VALUE(${ST}) AS st,
    SUM(GREATEST(0, ROUND(COALESCE(c.Amount, 0)))) AS b,
    SUM(CASE WHEN c.Amount <= 2000 AND c.Amount > 0 THEN ROUND(c.Amount) ELSE 0 END) AS f
  FROM combined c
  LEFT JOIN tickets t
    ON c.BranchCode = t.BranchCode
  GROUP BY 1, 2
)
SELECT
  cp, r, cl, sub,
  FORMAT_DATE('%b %Y', pd) AS p,
  EXTRACT(YEAR FROM pd) * 100 + EXTRACT(MONTH FROM pd) AS ps,
  st, it,
  COUNT(*) AS n,
  SUM(b) AS b,
  SUM(f) AS f
FROM inv_item
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8
`;

/**
 * Query 3: Student Summary & Student Name Filter rollup.
 * Rolls up invoices for the top 250 student names in the Name dropdown plus top 50 invoices per campus.
 */
export const RECOVERY_STUDENT_SUMMARY_QUERY = `
${RECOVERY_BASE_CTE},
top_names AS (
  SELECT DISTINCT COALESCE(NULLIF(TRIM(Name), ''), 'Student') AS Name
  FROM combined
  ORDER BY 1
  LIMIT 250
),
inv_agg AS (
  SELECT
    c.Invoice_Number,
    ANY_VALUE(COALESCE(NULLIF(TRIM(c.Admission_Number), ''), 'Unknown')) AS adm,
    ANY_VALUE(COALESCE(NULLIF(TRIM(c.Name), ''), 'Student')) AS nm,
    ANY_VALUE(${SUB}) AS sub,
    ANY_VALUE(COALESCE(NULLIF(TRIM(t.RegionCode), ''), 'Unknown')) AS r,
    ANY_VALUE(${CP}) AS cp,
    ANY_VALUE(${CL}) AS cl,
    ANY_VALUE(FORMAT_DATE('%b %Y', COALESCE(c.Period, c.Date))) AS p,
    ANY_VALUE(EXTRACT(YEAR FROM COALESCE(c.Period, c.Date)) * 100 + EXTRACT(MONTH FROM COALESCE(c.Period, c.Date))) AS ps,
    ANY_VALUE(${ST}) AS st,
    ANY_VALUE(${TX}) AS tx,
    ANY_VALUE(${IT}) AS it,
    SUM(GREATEST(0, ROUND(COALESCE(c.Amount, 0)))) AS b,
    SUM(CASE WHEN c.Amount <= 2000 AND c.Amount > 0 THEN ROUND(c.Amount) ELSE 0 END) AS f
  FROM combined c
  LEFT JOIN tickets t
    ON c.BranchCode = t.BranchCode
  GROUP BY 1
),
ranked AS (
  SELECT
    ia.*,
    (tn.Name IS NOT NULL) AS in_top_names,
    ROW_NUMBER() OVER (PARTITION BY ia.cp ORDER BY ia.ps DESC, ia.b DESC) AS rn_cp
  FROM inv_agg ia
  LEFT JOIN top_names tn
    ON ia.nm = tn.Name
)
SELECT adm, nm, sub, r, cp, cl, p, ps, st, tx, it, b, f
FROM ranked
WHERE in_top_names OR rn_cp <= 50
`;

export const RECOVERY_COMBINED_QUERY = RECOVERY_INVOICE_ROLLUP_QUERY;
export const INVOICES_DETAILED_DATA_QUERY = RECOVERY_INVOICE_ROLLUP_QUERY;
export const INVOICES_DETAILED_OLD_STRUCTURE_QUERY = RECOVERY_ITEM_ROLLUP_QUERY;

function hasBigQueryCredentials(): boolean {
  return true; // sample data only
}

interface BigQueryClientLike {
  query(options: { query: string }): Promise<[Record<string, unknown>[]]>;
}

async function createBigQueryClient(): Promise<BigQueryClientLike> {
  return mockBigQuery;
}

function normalizeInvoiceStatus(raw?: string | null): InvoiceStatus {
  const s = (raw || "").trim().toLowerCase();
  if (s.includes("paid") && !s.includes("unpaid")) return "Paid In Full";
  if (s.includes("void")) return "Voided";
  if (s.includes("reject") || s.includes("decline")) return "Rejected";
  if (s.includes("open") || s.includes("unpaid") || s.includes("pending")) {
    return "Open";
  }
  // unrecognised status: show it as Unknown, never assume it was paid
  return "Unknown";
}

interface CompactSummaryPayload {
  campuses: string[];
  regions: string[];
  classes: string[];
  subsidiaries: string[];
  periods: string[];
  periodSorts: number[];
  statuses: InvoiceStatus[];
  txs: string[];
  names: string[];
  // [cpIdx, rIdx, clIdx, subIdx, pIdx, stIdx, txIdx, invoiceCount, billedAmount, fineAmount]
  invRows: [number, number, number, number, number, number, number, number, number, number][];
  // [adm, nm, subIdx, rIdx, cpIdx, clIdx, pIdx, stIdx, txIdx, it, billedAmount, fineAmount]
  students: [string, string, number, number, number, number, number, number, number, string, number, number][];
}

interface CompactItemPayload {
  campuses: string[];
  regions: string[];
  classes: string[];
  subsidiaries: string[];
  periods: string[];
  periodSorts: number[];
  statuses: InvoiceStatus[];
  items: string[];
  // [cpIdx, rIdx, clIdx, subIdx, pIdx, stIdx, itIdx, invoiceCount, billedAmount, fineAmount]
  itemRows: [number, number, number, number, number, number, number, number, number, number][];
}

function internFactory<T extends string | number>() {
  const list: T[] = [];
  const map = new Map<T, number>();
  return {
    list,
    idx(val: T): number {
      let i = map.get(val);
      if (i === undefined) {
        i = list.length;
        list.push(val);
        map.set(val, i);
      }
      return i;
    },
  };
}

const loadCachedRecoverySummary = cached(
  "recovery-summary-v5",
  async (): Promise<CompactSummaryPayload> => {
    const bq = await createBigQueryClient();
    const [[rawInv], [rawStudents]] = await Promise.all([
      bq.query({ query: RECOVERY_INVOICE_ROLLUP_QUERY }),
      bq.query({ query: RECOVERY_STUDENT_SUMMARY_QUERY }),
    ]);

    const cpDict = internFactory<string>();
    const rDict = internFactory<string>();
    const clDict = internFactory<string>();
    const subDict = internFactory<string>();
    const pDict = internFactory<string>();
    const periodSorts: number[] = [];
    const stDict = internFactory<InvoiceStatus>();
    const txDict = internFactory<string>();
    const nameSet = new Set<string>();

    const getPeriodIdx = (p: string, ps: number) => {
      const idx = pDict.idx(p);
      if (periodSorts[idx] === undefined) {
        periodSorts[idx] = ps;
      }
      return idx;
    };

    const invRows: CompactSummaryPayload["invRows"] = [];
    for (const row of rawInv ?? []) {
      const cp = known(row.cp);
      const r = known(row.r);
      const cl = known(row.cl);
      const sub =
        known(row.sub);
      const p = String(row.p ?? "Jan 2025").trim() || "Jan 2025";
      const ps = Number(row.ps ?? 202501) || 202501;
      const st = normalizeInvoiceStatus(String(row.st ?? ""));
      const tx =
        known(row.tx);
      const n = Math.max(0, Math.round(Number(row.n ?? 0) || 0));
      const b = Math.max(0, Math.round(Number(row.b ?? 0) || 0));
      const f = Math.max(0, Math.round(Number(row.f ?? 0) || 0));

      invRows.push([
        cpDict.idx(cp),
        rDict.idx(r),
        clDict.idx(cl),
        subDict.idx(sub),
        getPeriodIdx(p, ps),
        stDict.idx(st),
        txDict.idx(tx),
        n,
        b,
        f,
      ]);
    }

    const students: CompactSummaryPayload["students"] = [];
    for (const row of rawStudents ?? []) {
      const adm = known(row.adm);
      const nm = known(row.nm);
      nameSet.add(nm);
      const sub =
        known(row.sub);
      const r = known(row.r);
      const cp = known(row.cp);
      const cl = known(row.cl);
      const p = String(row.p ?? "Jan 2025").trim() || "Jan 2025";
      const ps = Number(row.ps ?? 202501) || 202501;
      const st = normalizeInvoiceStatus(String(row.st ?? ""));
      const tx =
        known(row.tx);
      const it =
        known(row.it);
      const b = Math.max(0, Math.round(Number(row.b ?? 0) || 0));
      const f = Math.max(0, Math.round(Number(row.f ?? 0) || 0));

      students.push([
        adm,
        nm,
        subDict.idx(sub),
        rDict.idx(r),
        cpDict.idx(cp),
        clDict.idx(cl),
        getPeriodIdx(p, ps),
        stDict.idx(st),
        txDict.idx(tx),
        it,
        b,
        f,
      ]);
    }

    const names = [...nameSet].filter(Boolean).sort().slice(0, 250);

    return {
      campuses: cpDict.list,
      regions: rDict.list,
      classes: clDict.list,
      subsidiaries: subDict.list,
      periods: pDict.list,
      periodSorts,
      statuses: stDict.list,
      txs: txDict.list,
      names,
      invRows,
      students,
    };
  },
  { compress: true },
);

const loadCachedRecoveryItems = cached(
  "recovery-items-v5",
  async (): Promise<CompactItemPayload> => {
    const bq = await createBigQueryClient();
    const [rawItems] = await bq.query({ query: RECOVERY_ITEM_ROLLUP_QUERY });

    const cpDict = internFactory<string>();
    const rDict = internFactory<string>();
    const clDict = internFactory<string>();
    const subDict = internFactory<string>();
    const pDict = internFactory<string>();
    const periodSorts: number[] = [];
    const stDict = internFactory<InvoiceStatus>();
    const itDict = internFactory<string>();

    const getPeriodIdx = (p: string, ps: number) => {
      const idx = pDict.idx(p);
      if (periodSorts[idx] === undefined) {
        periodSorts[idx] = ps;
      }
      return idx;
    };

    const itemRows: CompactItemPayload["itemRows"] = [];
    for (const row of rawItems ?? []) {
      const cp = known(row.cp);
      const r = known(row.r);
      const cl = known(row.cl);
      const sub =
        known(row.sub);
      const p = String(row.p ?? "Jan 2025").trim() || "Jan 2025";
      const ps = Number(row.ps ?? 202501) || 202501;
      const st = normalizeInvoiceStatus(String(row.st ?? ""));
      const it =
        known(row.it);
      const n = Math.max(0, Math.round(Number(row.n ?? 0) || 0));
      const b = Math.max(0, Math.round(Number(row.b ?? 0) || 0));
      const f = Math.max(0, Math.round(Number(row.f ?? 0) || 0));

      itemRows.push([
        cpDict.idx(cp),
        rDict.idx(r),
        clDict.idx(cl),
        subDict.idx(sub),
        getPeriodIdx(p, ps),
        stDict.idx(st),
        itDict.idx(it),
        n,
        b,
        f,
      ]);
    }

    return {
      campuses: cpDict.list,
      regions: rDict.list,
      classes: clDict.list,
      subsidiaries: subDict.list,
      periods: pDict.list,
      periodSorts,
      statuses: stDict.list,
      items: itDict.list,
      itemRows,
    };
  },
  { compress: true },
);

const uniq = (items: string[]) => [...new Set(items.filter(Boolean))].sort();

interface AggRow {
  campus: string;
  region: string;
  className: string;
  subsidiary: string;
  period: string;
  periodSort: number;
  status: InvoiceStatus;
  invoiceCount: number;
  billedAmount: number;
  recoveredAmount: number;
  outstandingAmount: number;
  voidedAmount: number;
  fineAmount: number;
}

function computeStatusAmounts(status: InvoiceStatus, billedAmount: number) {
  let recoveredAmount = 0;
  let outstandingAmount = 0;
  let voidedAmount = 0;
  if (status === "Voided") {
    voidedAmount = billedAmount;
  } else if (status === "Paid In Full") {
    recoveredAmount = billedAmount;
  } else if (status === "Open" || status === "Rejected") {
    outstandingAmount = billedAmount;
  }
  return { recoveredAmount, outstandingAmount, voidedAmount };
}

function buildRecoveryDashboardView(
  summaryPayload: CompactSummaryPayload | null,
  itemPayload: CompactItemPayload | null,
  filters: RecoveryFilterParams,
  projectId: string,
  queryError?: string,
): RecoveryDashboardData {
  if (!summaryPayload || !itemPayload) {
    return {
      meta: {
        mode: "bigquery",
        projectId,
        updatedTill: new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        scopeNote: "The data is from 1st Jan 2025 to day minus one (D-1)",
        refreshedAt: new Date().toISOString(),
        refreshRule: "Refreshes twice a day",
        ...(queryError ? { error: queryError } : {}),
      },
      filterOptions: {
        campuses: [],
        classes: [],
        subsidiaries: [],
        periods: [],
        names: [],
        applyingTransactions: [],
        statuses: ["Paid In Full", "Open", "Rejected", "Voided", "Unknown"],
        items: [],
      },
      kpis: {
        totalInvoices: 0,
        billedAmount: 0,
        totalRecoveredAmount: 0,
        recoveredPercentage: 0,
        outstandingAmount: 0,
        amountVoided: 0,
        totalPaidInvoices: 0,
      },
      monthlyAmountTrend: [],
      monthlyInvoiceTrend: [],
      statusAmountDistribution: [],
      campusRegionRecovery: [],
      classRecoveryTable: {
        rows: [],
        grandTotal: {
          recovered: 0,
          outstanding: 0,
          totalBilled: 0,
          recoveryRatePct: 0,
        },
      },
      fineByRegionCampus: [],
      studentSummaryRows: [],
    };
  }

  // Choose the most specific pre-aggregated slice based on active filters:
  // 1) If studentName is selected, aggregate directly from the student invoices slice.
  // 2) Else if item is selected (and applyingTransaction is not), aggregate from itemPayload.
  // 3) Otherwise, aggregate from summaryPayload.invRows.
  const filteredAgg: AggRow[] = [];

  if (filters.studentName) {
    for (const s of summaryPayload.students) {
      const [
        ,
        nm,
        subIdx,
        rIdx,
        cpIdx,
        clIdx,
        pIdx,
        stIdx,
        txIdx,
        it,
        billed,
        fine,
      ] = s;
      const campus = summaryPayload.campuses[cpIdx] ?? UNKNOWN;
      const region = summaryPayload.regions[rIdx] ?? UNKNOWN;
      const className = summaryPayload.classes[clIdx] ?? UNKNOWN;
      const subsidiary =
        summaryPayload.subsidiaries[subIdx] ?? UNKNOWN;
      const period = summaryPayload.periods[pIdx] ?? "Jan 2025";
      const periodSort = summaryPayload.periodSorts[pIdx] ?? 202501;
      const status = summaryPayload.statuses[stIdx] ?? "Unknown";
      const tx = summaryPayload.txs[txIdx] ?? UNKNOWN;

      if (
        nm === filters.studentName &&
        (!filters.campus || campus === filters.campus) &&
        (!filters.className || className === filters.className) &&
        (!filters.subsidiary || subsidiary === filters.subsidiary) &&
        (!filters.period || period === filters.period) &&
        (!filters.applyingTransaction || tx === filters.applyingTransaction) &&
        (!filters.status || status === filters.status) &&
        (!filters.item || it === filters.item)
      ) {
        const { recoveredAmount, outstandingAmount, voidedAmount } =
          computeStatusAmounts(status, billed);
        filteredAgg.push({
          campus,
          region,
          className,
          subsidiary,
          period,
          periodSort,
          status,
          invoiceCount: 1,
          billedAmount: billed,
          recoveredAmount,
          outstandingAmount,
          voidedAmount,
          fineAmount: fine,
        });
      }
    }
  } else if (filters.item) {
    for (const row of itemPayload.itemRows) {
      const [
        cpIdx,
        rIdx,
        clIdx,
        subIdx,
        pIdx,
        stIdx,
        itIdx,
        n,
        billed,
        fine,
      ] = row;
      const campus = itemPayload.campuses[cpIdx] ?? UNKNOWN;
      const region = itemPayload.regions[rIdx] ?? UNKNOWN;
      const className = itemPayload.classes[clIdx] ?? UNKNOWN;
      const subsidiary =
        itemPayload.subsidiaries[subIdx] ?? UNKNOWN;
      const period = itemPayload.periods[pIdx] ?? "Jan 2025";
      const periodSort = itemPayload.periodSorts[pIdx] ?? 202501;
      const status = itemPayload.statuses[stIdx] ?? "Unknown";
      const item = itemPayload.items[itIdx] ?? UNKNOWN;

      if (
        item === filters.item &&
        (!filters.campus || campus === filters.campus) &&
        (!filters.className || className === filters.className) &&
        (!filters.subsidiary || subsidiary === filters.subsidiary) &&
        (!filters.period || period === filters.period) &&
        (!filters.status || status === filters.status)
      ) {
        const { recoveredAmount, outstandingAmount, voidedAmount } =
          computeStatusAmounts(status, billed);
        filteredAgg.push({
          campus,
          region,
          className,
          subsidiary,
          period,
          periodSort,
          status,
          invoiceCount: n,
          billedAmount: billed,
          recoveredAmount,
          outstandingAmount,
          voidedAmount,
          fineAmount: fine,
        });
      }
    }
  } else {
    for (const row of summaryPayload.invRows) {
      const [
        cpIdx,
        rIdx,
        clIdx,
        subIdx,
        pIdx,
        stIdx,
        txIdx,
        n,
        billed,
        fine,
      ] = row;
      const campus = summaryPayload.campuses[cpIdx] ?? UNKNOWN;
      const region = summaryPayload.regions[rIdx] ?? UNKNOWN;
      const className = summaryPayload.classes[clIdx] ?? UNKNOWN;
      const subsidiary =
        summaryPayload.subsidiaries[subIdx] ?? UNKNOWN;
      const period = summaryPayload.periods[pIdx] ?? "Jan 2025";
      const periodSort = summaryPayload.periodSorts[pIdx] ?? 202501;
      const status = summaryPayload.statuses[stIdx] ?? "Unknown";
      const tx = summaryPayload.txs[txIdx] ?? UNKNOWN;

      if (
        (!filters.campus || campus === filters.campus) &&
        (!filters.className || className === filters.className) &&
        (!filters.subsidiary || subsidiary === filters.subsidiary) &&
        (!filters.period || period === filters.period) &&
        (!filters.applyingTransaction || tx === filters.applyingTransaction) &&
        (!filters.status || status === filters.status)
      ) {
        const { recoveredAmount, outstandingAmount, voidedAmount } =
          computeStatusAmounts(status, billed);
        filteredAgg.push({
          campus,
          region,
          className,
          subsidiary,
          period,
          periodSort,
          status,
          invoiceCount: n,
          billedAmount: billed,
          recoveredAmount,
          outstandingAmount,
          voidedAmount,
          fineAmount: fine,
        });
      }
    }
  }

  // 1. 6 KPI Scorecards + Total Paid Invoices (distinct Invoice_Number counts)
  const totalInvoices = filteredAgg.reduce((s, r) => s + r.invoiceCount, 0);
  const billedAmount = filteredAgg.reduce((s, r) => s + r.billedAmount, 0);
  const totalRecoveredAmount = filteredAgg.reduce(
    (s, r) => s + r.recoveredAmount,
    0,
  );
  const outstandingAmount = filteredAgg.reduce(
    (s, r) => s + r.outstandingAmount,
    0,
  );
  const amountVoided = filteredAgg.reduce((s, r) => s + r.voidedAmount, 0);
  const netCollectibleBilled = Math.max(1, billedAmount - amountVoided);
  const recoveredPercentage = Number(
    ((totalRecoveredAmount / netCollectibleBilled) * 100).toFixed(1),
  );
  const totalPaidInvoices = filteredAgg
    .filter((r) => r.status === "Paid In Full")
    .reduce((s, r) => s + r.invoiceCount, 0);

  // Build period-agnostic matching rows so single-period views can compare against the previous period
  const nonPeriodAgg: AggRow[] = [];
  if (filters.item) {
    for (const row of itemPayload.itemRows) {
      const [cpIdx, rIdx, clIdx, subIdx, pIdx, stIdx, itIdx, n, billed, fine] =
        row;
      const campus = itemPayload.campuses[cpIdx] ?? UNKNOWN;
      const region = itemPayload.regions[rIdx] ?? UNKNOWN;
      const className = itemPayload.classes[clIdx] ?? UNKNOWN;
      const subsidiary = itemPayload.subsidiaries[subIdx] ?? UNKNOWN;
      const period = itemPayload.periods[pIdx] ?? "Jan 2025";
      const periodSort = itemPayload.periodSorts[pIdx] ?? 202501;
      const status = itemPayload.statuses[stIdx] ?? "Unknown";
      const item = itemPayload.items[itIdx] ?? UNKNOWN;
      if (
        item === filters.item &&
        (!filters.campus || campus === filters.campus) &&
        (!filters.className || className === filters.className) &&
        (!filters.subsidiary || subsidiary === filters.subsidiary) &&
        (!filters.status || status === filters.status)
      ) {
        const { recoveredAmount, outstandingAmount, voidedAmount } =
          computeStatusAmounts(status, billed);
        nonPeriodAgg.push({
          campus,
          region,
          className,
          subsidiary,
          period,
          periodSort,
          status,
          invoiceCount: n,
          billedAmount: billed,
          recoveredAmount,
          outstandingAmount,
          voidedAmount,
          fineAmount: fine,
        });
      }
    }
  } else {
    for (const row of summaryPayload.invRows) {
      const [cpIdx, rIdx, clIdx, subIdx, pIdx, stIdx, txIdx, n, billed, fine] =
        row;
      const campus = summaryPayload.campuses[cpIdx] ?? UNKNOWN;
      const region = summaryPayload.regions[rIdx] ?? UNKNOWN;
      const className = summaryPayload.classes[clIdx] ?? UNKNOWN;
      const subsidiary = summaryPayload.subsidiaries[subIdx] ?? UNKNOWN;
      const period = summaryPayload.periods[pIdx] ?? "Jan 2025";
      const periodSort = summaryPayload.periodSorts[pIdx] ?? 202501;
      const status = summaryPayload.statuses[stIdx] ?? "Unknown";
      const tx = summaryPayload.txs[txIdx] ?? UNKNOWN;
      if (
        (!filters.campus || campus === filters.campus) &&
        (!filters.className || className === filters.className) &&
        (!filters.subsidiary || subsidiary === filters.subsidiary) &&
        (!filters.applyingTransaction || tx === filters.applyingTransaction) &&
        (!filters.status || status === filters.status)
      ) {
        const { recoveredAmount, outstandingAmount, voidedAmount } =
          computeStatusAmounts(status, billed);
        nonPeriodAgg.push({
          campus,
          region,
          className,
          subsidiary,
          period,
          periodSort,
          status,
          invoiceCount: n,
          billedAmount: billed,
          recoveredAmount,
          outstandingAmount,
          voidedAmount,
          fineAmount: fine,
        });
      }
    }
  }

  const allByPeriod = new Map<string, { sort: number; rows: AggRow[] }>();
  for (const r of nonPeriodAgg) {
    const entry = allByPeriod.get(r.period) ?? { sort: r.periodSort, rows: [] };
    entry.rows.push(r);
    allByPeriod.set(r.period, entry);
  }
  const allActivePeriods = [...allByPeriod.entries()].sort(
    (a, b) => a[1].sort - b[1].sort,
  );

  function summarizePeriodRows(rs: AggRow[]) {
    const inv = rs.reduce((s, r) => s + r.invoiceCount, 0);
    const bil = rs.reduce((s, r) => s + r.billedAmount, 0);
    const rec = rs.reduce((s, r) => s + r.recoveredAmount, 0);
    const out = rs.reduce((s, r) => s + r.outstandingAmount, 0);
    const voi = rs.reduce((s, r) => s + r.voidedAmount, 0);
    const netCol = Math.max(1, bil - voi);
    const recPct = Number(((rec / netCol) * 100).toFixed(1));
    const paidInv = rs
      .filter((r) => r.status === "Paid In Full")
      .reduce((s, r) => s + r.invoiceCount, 0);
    return {
      totalInvoices: inv,
      billedAmount: bil,
      totalRecoveredAmount: rec,
      recoveredPercentage: recPct,
      outstandingAmount: out,
      amountVoided: voi,
      totalPaidInvoices: paidInv,
    };
  }

  let prevKpis: RecoveryDashboardData["prevKpis"];
  if (filters.period) {
    const idx = allActivePeriods.findIndex(([p]) => p === filters.period);
    if (idx > 0) {
      const [prevP, { rows: prevRows }] = allActivePeriods[idx - 1];
      const prevSum = summarizePeriodRows(prevRows);
      prevKpis = {
        label: `vs ${prevP}`,
        ...prevSum,
      };
    }
  } else if (allActivePeriods.length >= 2) {
    const [currP, { rows: currRows }] =
      allActivePeriods[allActivePeriods.length - 1];
    const [prevP, { rows: prevRows }] =
      allActivePeriods[allActivePeriods.length - 2];
    const currSum = summarizePeriodRows(currRows);
    const prevSum = summarizePeriodRows(prevRows);
    prevKpis = {
      label: `${currP} vs ${prevP}`,
      currentInvoices: currSum.totalInvoices,
      currentBilled: currSum.billedAmount,
      currentRecovered: currSum.totalRecoveredAmount,
      currentRecoveredPct: currSum.recoveredPercentage,
      currentOutstanding: currSum.outstandingAmount,
      currentVoided: currSum.amountVoided,
      currentPaidInvoices: currSum.totalPaidInvoices,
      ...prevSum,
    };
  }

  // 2. Monthly Amount Trend & Monthly Invoice Count Trend
  const periodMap = new Map<
    string,
    { sort: number; rows: AggRow[] }
  >();
  for (const r of filteredAgg) {
    const entry = periodMap.get(r.period) ?? { sort: r.periodSort, rows: [] };
    entry.rows.push(r);
    periodMap.set(r.period, entry);
  }

  const sortedPeriods = [...periodMap.entries()].sort(
    (a, b) => a[1].sort - b[1].sort,
  );

  const monthlyAmountTrend = sortedPeriods.map(([period, { rows }]) => ({
    period,
    billedAmount: rows.reduce((s, r) => s + r.billedAmount, 0),
    recoveryAmount: rows.reduce((s, r) => s + r.recoveredAmount, 0),
    outstandingAmount: rows.reduce((s, r) => s + r.outstandingAmount, 0),
  }));

  const monthlyInvoiceTrend = sortedPeriods.map(([period, { rows }]) => ({
    period,
    Invoice_Number: rows.reduce((s, r) => s + r.invoiceCount, 0),
    paidInFull: rows
      .filter((r) => r.status === "Paid In Full")
      .reduce((s, r) => s + r.invoiceCount, 0),
    openInvoices: rows
      .filter((r) => r.status === "Open")
      .reduce((s, r) => s + r.invoiceCount, 0),
    rejectedInvoices: rows
      .filter((r) => r.status === "Rejected")
      .reduce((s, r) => s + r.invoiceCount, 0),
    voidedInvoices: rows
      .filter((r) => r.status === "Voided")
      .reduce((s, r) => s + r.invoiceCount, 0),
  }));

  // 3. Distribution of Amount by Status
  const statuses: InvoiceStatus[] = [
    "Paid In Full",
    "Open",
    "Voided",
    "Rejected",
  ];
  const statusAmountDistribution = statuses.map((st) => {
    const matching = filteredAgg.filter((r) => r.status === st);
    return {
      name: st,
      value: matching.reduce((s, r) => s + r.billedAmount, 0),
      count: matching.reduce((s, r) => s + r.invoiceCount, 0),
    };
  });

  // 4. Campus & Region by Recovery Status
  const byCampus = new Map<string, AggRow[]>();
  for (const r of filteredAgg) {
    let arr = byCampus.get(r.campus);
    if (!arr) {
      arr = [];
      byCampus.set(r.campus, arr);
    }
    arr.push(r);
  }

  const campusRegionRecovery = [...byCampus.entries()]
    .map(([campus, rs]) => {
      const region = rs[0]?.region ?? "";
      const shortCampus = campus
        .replace("TMUC ", "")
        .replace("NSE ", "")
        .replace(" (H-11)", "")
        .replace(" Phase 5", "")
        .replace(" Block 4", "");
      return {
        campus,
        region,
        label: `${shortCampus} (${region.split(" ")[0]})`,
        Recovered: rs.reduce((s, r) => s + r.recoveredAmount, 0),
        Outstanding: rs.reduce((s, r) => s + r.outstandingAmount, 0),
        Voided: rs.reduce((s, r) => s + r.voidedAmount, 0),
      };
    })
    .sort((a, b) => b.Recovered - a.Recovered);

  // 5. Recovery Status by Class Table + Grand Total
  const byClass = new Map<string, AggRow[]>();
  for (const r of filteredAgg) {
    let arr = byClass.get(r.className);
    if (!arr) {
      arr = [];
      byClass.set(r.className, arr);
    }
    arr.push(r);
  }

  const classRows = [...byClass.entries()]
    .map(([className, rs]) => {
      const recovered = rs.reduce((s, r) => s + r.recoveredAmount, 0);
      const outstanding = rs.reduce((s, r) => s + r.outstandingAmount, 0);
      const totalBilled = recovered + outstanding;
      const recoveryRatePct =
        totalBilled === 0
          ? 0
          : Number(((recovered / totalBilled) * 100).toFixed(1));
      return {
        className,
        recovered,
        outstanding,
        totalBilled,
        recoveryRatePct,
      };
    })
    .sort((a, b) => b.recovered - a.recovered);

  const gtRecovered = classRows.reduce((s, r) => s + r.recovered, 0);
  const gtOutstanding = classRows.reduce((s, r) => s + r.outstanding, 0);
  const gtTotal = gtRecovered + gtOutstanding;

  // 6. Fine Amount By Region & Campus
  const fineByRegionCampus = [...byCampus.entries()]
    .map(([campus, rs]) => {
      const region = rs[0]?.region ?? "";
      const shortCampus = campus
        .replace("TMUC ", "")
        .replace("NSE ", "")
        .replace(" (H-11)", "")
        .replace(" Phase 5", "")
        .replace(" Block 4", "");
      return {
        campus,
        region,
        label: `${shortCampus} · ${region.split(" ")[0]}`,
        fineAmount: rs.reduce((s, r) => s + r.fineAmount, 0),
      };
    })
    .sort((a, b) => b.fineAmount - a.fineAmount);

  // 7. Student Summary Table rows
  const studentSummaryRows: RecoveryStudentSummaryRow[] = [];
  for (const s of summaryPayload.students) {
    if (studentSummaryRows.length >= 500) break;
    const [
      adm,
      nm,
      subIdx,
      ,
      cpIdx,
      clIdx,
      pIdx,
      stIdx,
      txIdx,
      it,
      billed,
    ] = s;
    const campus = summaryPayload.campuses[cpIdx] ?? UNKNOWN;
    const className = summaryPayload.classes[clIdx] ?? UNKNOWN;
    const subsidiary =
      summaryPayload.subsidiaries[subIdx] ?? UNKNOWN;
    const period = summaryPayload.periods[pIdx] ?? "Jan 2025";
    const status = summaryPayload.statuses[stIdx] ?? "Unknown";
    const tx = summaryPayload.txs[txIdx] ?? UNKNOWN;

    if (
      (!filters.campus || campus === filters.campus) &&
      (!filters.className || className === filters.className) &&
      (!filters.subsidiary || subsidiary === filters.subsidiary) &&
      (!filters.period || period === filters.period) &&
      (!filters.studentName || nm === filters.studentName) &&
      (!filters.applyingTransaction || tx === filters.applyingTransaction) &&
      (!filters.status || status === filters.status) &&
      (!filters.item || it === filters.item)
    ) {
      const { recoveredAmount, outstandingAmount } = computeStatusAmounts(
        status,
        billed,
      );
      studentSummaryRows.push({
        admissionNo: adm,
        name: nm,
        subsidiary,
        campus,
        className,
        status,
        amount: billed,
        recoveredAmount,
        outstandingAmount,
        item: it,
        period,
        applyingTransaction: tx,
      });
    }
  }

  const allPeriodsSorted = summaryPayload.periods
    .map((p, i) => ({ p, sort: summaryPayload.periodSorts[i] ?? 202501 }))
    .sort((a, b) => a.sort - b.sort)
    .map((x) => x.p);

  return {
    meta: {
      mode: "bigquery",
      projectId,
      updatedTill: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      scopeNote: "The data is from 1st Jan 2025 to day minus one (D-1)",
      refreshedAt: new Date().toISOString(),
      refreshRule: "Refreshes twice a day",
      notes: [
        {
          tone: "info",
          text: "Amounts here are the full fee before concessions (sibling, staff and other discounts are not subtracted). The Open Invoices dashboard shows amounts after concessions, so its paid and open totals are lower for the same invoices. Invoice counts are the same on both.",
        },
      ],
      ...(queryError ? { error: queryError } : {}),
    },
    filterOptions: {
      campuses: uniq(summaryPayload.campuses),
      classes: uniq(summaryPayload.classes),
      subsidiaries: uniq(summaryPayload.subsidiaries),
      periods: allPeriodsSorted,
      names: summaryPayload.names,
      applyingTransactions: uniq(summaryPayload.txs),
      statuses: ["Paid In Full", "Open", "Rejected", "Voided", "Unknown"],
      items: uniq(itemPayload.items),
    },
    kpis: {
      totalInvoices,
      billedAmount,
      totalRecoveredAmount,
      recoveredPercentage,
      outstandingAmount,
      amountVoided,
      totalPaidInvoices,
    },
    prevKpis,
    monthlyAmountTrend,
    monthlyInvoiceTrend,
    statusAmountDistribution,
    campusRegionRecovery,
    classRecoveryTable: {
      rows: classRows,
      grandTotal: {
        recovered: gtRecovered,
        outstanding: gtOutstanding,
        totalBilled: gtTotal,
        recoveryRatePct:
          gtTotal === 0
            ? 0
            : Number(((gtRecovered / gtTotal) * 100).toFixed(1)),
      },
    },
    fineByRegionCampus,
    studentSummaryRows,
  };
}

export async function getRecoveryDashboardData(
  filters: RecoveryFilterParams = {},
): Promise<RecoveryDashboardData> {
  const isBq = hasBigQueryCredentials();
  const projectId =
    process.env.BIGQUERY_PROJECT_ID ||
    process.env.GCP_PROJECT_ID ||
    DEFAULT_BQ_PROJECT;

  if (!isBq) {
    return buildRecoveryDashboardView(
      null,
      null,
      filters,
      projectId,
      "Unable to load live data: sample data credentials are not configured.",
    );
  }

  const [summaryPayload, itemPayload] = await Promise.all([
    loadCachedRecoverySummary(),
    loadCachedRecoveryItems(),
  ]);

  if (!summaryPayload || !itemPayload) {
    return buildRecoveryDashboardView(
      null,
      null,
      filters,
      projectId,
      "Unable to load live data from sample data.",
    );
  }

  return buildRecoveryDashboardView(
    summaryPayload,
    itemPayload,
    filters,
    projectId,
  );
}
