"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { DataNotes } from "@/components/ui/DataNotice";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  HandCoins,
  Loader2,
  Receipt,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Donut, MultiLineYAxisTick, TopAllToggle } from "@/components/charts/Charts";
import BarList from "@/components/ui/BarList";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import InfoTooltip from "@/components/ui/InfoTooltip";
import KpiCard from "@/components/ui/KpiCard";
import StorySection, { Card, Insight } from "@/components/ui/StorySection";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { authFetch } from "@/lib/auth-fetch";
import { completeMonths, computeSeriesForecast, type ForecastPoint } from "@/lib/forecast";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { replaceUrlParams } from "@/lib/url-filters";
import type {
  InvoiceStatus,
  RecoveryDashboardData,
  RecoveryFilterParams,
} from "@/lib/data/recovery/types";
import { fmt } from "@/lib/format";
import { CHART, INK } from "@/lib/theme";

const formatPKR = (amount: number) => {
  if (amount >= 1_000_000) {
    return `PKR ${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    return `PKR ${(amount / 1_000).toFixed(0)}K`;
  }
  return `PKR ${fmt(amount)}`;
};

function statusBadge(status: InvoiceStatus) {
  const cls =
    status === "Paid In Full"
      ? "good"
      : status === "Open"
        ? "warn"
        : "bad";
  return <span className={`pill ${cls}`}>{status}</span>;
}

export default function RecoveryDashboard({
  initialData,
  initialFilters,
  defaultPeriod = "",
  fallbackForecastSeries = [],
}: {
  initialData: RecoveryDashboardData;
  initialFilters?: RecoveryFilterParams;
  defaultPeriod?: string;
  fallbackForecastSeries?: ForecastPoint[];
}) {
  const [filters, setFilters] = useState<RecoveryFilterParams>(
    () => initialFilters ?? (defaultPeriod ? { period: defaultPeriod } : {}),
  );
  const [data, setData] = useState<RecoveryDashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(
    initialData.meta.error ?? null,
  );
  const [tableSearch, setTableSearch] = useState("");
  const [showMoreFilters, setShowMoreFilters] = useState(() =>
    Boolean(
      initialFilters?.className ||
        initialFilters?.studentName ||
        initialFilters?.applyingTransaction ||
        initialFilters?.item,
    ),
  );
  const [page, setPage] = useState(0);
  const [showAllCampuses, setShowAllCampuses] = useState(false);
  const pageSize = 10;
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  function syncUrl(next: RecoveryFilterParams) {
    const periodParam =
      next.period === defaultPeriod
        ? undefined
        : next.period
          ? next.period
          : defaultPeriod
            ? "all"
            : undefined;
    replaceUrlParams({
      period: periodParam,
      campus: next.campus,
      subsidiary: next.subsidiary,
      status: next.status,
      className: next.className,
      studentName: next.studentName,
      applyingTransaction: next.applyingTransaction,
      item: next.item,
    });
  }

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function runRecoveryQuery(next: RecoveryFilterParams) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setLoading(true);
    setFetchError(null);

    try {
      const qs = new URLSearchParams();
      if (next.campus) qs.set("campus", next.campus);
      if (next.className) qs.set("className", next.className);
      if (next.subsidiary) qs.set("subsidiary", next.subsidiary);
      if (next.period) qs.set("period", next.period);
      if (next.studentName) qs.set("studentName", next.studentName);
      if (next.applyingTransaction) {
        qs.set("applyingTransaction", next.applyingTransaction);
      }
      if (next.status) qs.set("status", next.status);
      if (next.item) qs.set("item", next.item);

      const res = await authFetch(`/api/dashboards/recovery?${qs.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = (await res.json()) as RecoveryDashboardData;
      if (seq !== reqSeqRef.current) return;
      setData(updated);
      if (updated.meta.error) setFetchError(updated.meta.error);
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        return;
      }
      if (seq === reqSeqRef.current) {
        setFetchError(
          "Unable to load live data from sample data. Please try again.",
        );
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
      }
    }
  }

  function updateFilter<K extends keyof RecoveryFilterParams>(
    key: K,
    value: RecoveryFilterParams[K],
  ) {
    const next: RecoveryFilterParams = {
      ...filters,
      [key]: value || undefined,
    };
    setFilters(next);
    setPage(0);
    syncUrl(next);
    void runRecoveryQuery(next);
  }

  function resetAllFilters() {
    const defFilters: RecoveryFilterParams = defaultPeriod
      ? { period: defaultPeriod }
      : {};
    setFilters(defFilters);
    setTableSearch("");
    setPage(0);
    replaceUrlParams({});
    void runRecoveryQuery(defFilters);
  }

  const anyFilterActive =
    Boolean(filters.campus) ||
    Boolean(filters.className) ||
    Boolean(filters.subsidiary) ||
    Boolean(filters.studentName) ||
    Boolean(filters.applyingTransaction) ||
    Boolean(filters.status) ||
    Boolean(filters.item) ||
    (filters.period ?? "") !== defaultPeriod;
  const periodsList = data.filterOptions.periods;
  const latestPeriod = periodsList[periodsList.length - 1] ?? "";
  const prevPeriod = periodsList[periodsList.length - 2] ?? "";
  const secondaryActiveCount = [
    filters.className,
    filters.studentName,
    filters.applyingTransaction,
    filters.item,
  ].filter(Boolean).length;

  const searchedStudents = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return data.studentSummaryRows;
    return data.studentSummaryRows.filter(
      (r) =>
        r.admissionNo.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.campus.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q) ||
        r.subsidiary.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q),
    );
  }, [data.studentSummaryRows, tableSearch]);

  const totalPages = Math.max(1, Math.ceil(searchedStudents.length / pageSize));
  const pagedStudents = searchedStudents.slice(
    page * pageSize,
    page * pageSize + pageSize,
  );

  const k = data.kpis;
  const isEmpty = k.totalInvoices === 0;
  const sortedCampusRecovery = useMemo(
    () =>
      [...data.campusRegionRecovery].sort(
        (a, b) =>
          b.Recovered + b.Outstanding - (a.Recovered + a.Outstanding),
      ),
    [data.campusRegionRecovery],
  );
  const visibleCampusRecovery = useMemo(
    () =>
      showAllCampuses || sortedCampusRecovery.length <= 10
        ? sortedCampusRecovery
        : sortedCampusRecovery.slice(0, 10),
    [showAllCampuses, sortedCampusRecovery],
  );
  const topRecoveryCampus = sortedCampusRecovery[0];
  const topOutstandingCampus = [...data.campusRegionRecovery].sort(
    (a, b) => b.Outstanding - a.Outstanding,
  )[0];
  const topClassOutstanding = [...data.classRecoveryTable.rows].sort(
    (a, b) => b.outstanding - a.outstanding,
  )[0];
  const topFineCampus = data.fineByRegionCampus[0];

  const activeScopeText = filters.period
    ? `Showing ${filters.period} billing period`
    : `Showing All Periods (${periodsList[0] ?? "Jan 2025"} – ${latestPeriod || "Nov 2026"})`;

  // "All Periods" is a whole-history total: a one-month change beside it misleads, so no badge then.
  const allPeriods = !filters.period;
  const pk = data.prevKpis;
  const lastMoAmt =
    data.monthlyAmountTrend[data.monthlyAmountTrend.length - 1] ?? null;
  const prevMoAmt =
    data.monthlyAmountTrend[data.monthlyAmountTrend.length - 2] ?? null;
  const lastMoInv =
    data.monthlyInvoiceTrend[data.monthlyInvoiceTrend.length - 1] ?? null;
  const prevMoInv =
    data.monthlyInvoiceTrend[data.monthlyInvoiceTrend.length - 2] ?? null;
  const fallbackPeriodLabel =
    lastMoAmt && prevMoAmt
      ? `${lastMoAmt.period} vs ${prevMoAmt.period}`
      : "vs prev period";

  const totalInvoicesComp = buildKpiComparison({
    current: pk
      ? (pk.currentInvoices ?? k.totalInvoices)
      : (lastMoInv?.Invoice_Number ?? null),
    previous: pk ? pk.totalInvoices : (prevMoInv?.Invoice_Number ?? null),
    polarity: "neutral",
    periodLabel: pk?.label ?? fallbackPeriodLabel,
  });
  const billedComp = buildKpiComparison({
    current: pk
      ? (pk.currentBilled ?? k.billedAmount)
      : (lastMoAmt?.billedAmount ?? null),
    previous: pk ? pk.billedAmount : (prevMoAmt?.billedAmount ?? null),
    polarity: "neutral",
    periodLabel: pk?.label ?? fallbackPeriodLabel,
  });
  const recoveredComp = buildKpiComparison({
    current: pk
      ? (pk.currentRecovered ?? k.totalRecoveredAmount)
      : (lastMoAmt?.recoveryAmount ?? null),
    previous: pk ? pk.totalRecoveredAmount : (prevMoAmt?.recoveryAmount ?? null),
    polarity: "up",
    periodLabel: pk?.label ?? fallbackPeriodLabel,
  });
  const recoveredPctComp = buildKpiComparison({
    current: pk
      ? (pk.currentRecoveredPct ?? k.recoveredPercentage)
      : lastMoAmt &&
          lastMoAmt.recoveryAmount + lastMoAmt.outstandingAmount > 0
        ? Number(
            (
              (lastMoAmt.recoveryAmount /
                (lastMoAmt.recoveryAmount + lastMoAmt.outstandingAmount)) *
              100
            ).toFixed(1),
          )
        : null,
    previous: pk
      ? pk.recoveredPercentage
      : prevMoAmt &&
          prevMoAmt.recoveryAmount + prevMoAmt.outstandingAmount > 0
        ? Number(
            (
              (prevMoAmt.recoveryAmount /
                (prevMoAmt.recoveryAmount + prevMoAmt.outstandingAmount)) *
              100
            ).toFixed(1),
          )
        : null,
    polarity: "up",
    periodLabel: pk?.label ?? fallbackPeriodLabel,
    unit: "pct",
  });
  const outstandingComp = buildKpiComparison({
    current: pk
      ? (pk.currentOutstanding ?? k.outstandingAmount)
      : (lastMoAmt?.outstandingAmount ?? null),
    previous: pk ? pk.outstandingAmount : (prevMoAmt?.outstandingAmount ?? null),
    polarity: "down",
    periodLabel: pk?.label ?? fallbackPeriodLabel,
  });
  const voidedComp = buildKpiComparison({
    current: pk
      ? (pk.currentVoided ?? k.amountVoided)
      : (lastMoInv?.voidedInvoices ?? null),
    previous: pk ? pk.amountVoided : (prevMoInv?.voidedInvoices ?? null),
    polarity: "down",
    periodLabel: pk?.label ?? fallbackPeriodLabel,
  });
  const paidInvoicesComp = buildKpiComparison({
    current: pk
      ? (pk.currentPaidInvoices ?? k.totalPaidInvoices)
      : (lastMoInv?.paidInFull ?? null),
    previous: pk ? pk.totalPaidInvoices : (prevMoInv?.paidInFull ?? null),
    polarity: "up",
    periodLabel: pk?.label ?? fallbackPeriodLabel,
  });

  return (
    <>
      {/* ---------- 1. HEADER METADATA ---------- */}
      <div className="topbar">
        <div className="crumbs">
          Finance Dashboards / <b>NSE Recovery Dashboard</b>
        </div>
        <div className="topbar-right">
          <DataStatusBadge
            hasData={!isEmpty}
            projectId={data.meta.projectId}
          />
          <span className="badge">
            <Clock size={13} /> Updated Till: {data.meta.updatedTill}
          </span>
          <ThemeToggle />
        </div>
      </div>

      {fetchError && (
        <div className="live-error-banner" role="alert">
          <div>
            <b>Unable to load live data</b> — {fetchError}
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => resetAllFilters()}
          >
            <RotateCcw size={14} /> Retry
          </button>
        </div>
      )}

      <DataNotes notes={data.meta.notes} />

      {/* ---------- HERO ---------- */}
      <section className="hero">
        <div className="hero-mesh" aria-hidden />
        <div>
          <div className="hero-kicker">Finance · Fee Recovery & Receivables</div>
          <h1>NSE Recovery Dashboard</h1>
          <p className="hero-lead">
            <b>{activeScopeText}.</b> Collection realization stands at{" "}
            <b>{k.recoveredPercentage}%</b> of billed fee (before concessions)
            {topOutstandingCampus && topOutstandingCampus.Outstanding > 0 ? (
              <>
                , with <b>{topOutstandingCampus.campus}</b> prioritized for
                overdue receivable follow-up
              </>
            ) : null}
            . Exact invoice counts, PKR totals, and period-over-period deltas
            are detailed in the KPI scorecards below.
          </p>
          <div className="hero-tags">
            <span className="hero-tag">
              <Clock size={15} /> Reporting Window{" "}
              <b>
                {filters.period ||
                  `All Periods (${periodsList[0] ?? "Jan 2025"} – ${latestPeriod || "Nov 2026"})`}
              </b>
            </span>
            <span className="hero-tag warn">
              <Receipt size={15} /> Top Follow-Up{" "}
              <b>
                {topOutstandingCampus && topOutstandingCampus.Outstanding > 0
                  ? `${topOutstandingCampus.campus} (${topOutstandingCampus.region})`
                  : topRecoveryCampus?.campus ?? "On Track"}
              </b>
            </span>
          </div>
        </div>

        <div className="hero-points">
          <div className="hero-point">
            <HandCoins size={18} />
            <div>
              <b>Top recovering campus</b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {topRecoveryCampus
                  ? `Led by ${topRecoveryCampus.campus} (${topRecoveryCampus.region}) across selected fee items.`
                  : "Net collectible realization across selected campuses, classes, and fee items."}
              </div>
            </div>
          </div>
          <div className="hero-point">
            <Clock size={18} />
            <div>
              <b>
                Reporting Scope: {activeScopeText}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                Sample Data · Refreshes twice daily.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 2-MINUTE EXECUTIVE BRIEF ---------- */}
      <ExecutiveBrief
        title="Fee Recovery Executive Brief — 2-Minute Summary"
        subtitle={`Actionable campus drivers, class recovery rates & overdue escalation watchlist (${activeScopeText})`}
        items={
          isEmpty
            ? [
              {
                tone: "amber",
                badge: "0 Matching Invoices",
                text: (
                  <>
                    <b>No data available for the selected criteria:</b> Reset
                    active campus, class, period, or status filters to view
                    live invoice recovery records.
                  </>
                ),
              },
            ]
            : [
              {
                tone: k.recoveredPercentage >= 80 ? "green" : "amber",
                badge: topRecoveryCampus ? "Top campus" : "Recovery",
                text: (
                  <>
                    <b>Top Realizing Campus Driver:</b>{" "}
                    {topRecoveryCampus ? (
                      <>
                        <b>{topRecoveryCampus.campus}</b> (
                        {topRecoveryCampus.region}) leads network fee
                        collections ({formatPKR(topRecoveryCampus.Recovered)}{" "}
                        realized).
                      </>
                    ) : (
                      <>
                        Overall fee realization stands at{" "}
                        <b>{k.recoveredPercentage}%</b> for the selected slice.
                      </>
                    )}
                  </>
                ),
              },
              {
                tone: "blue",
                badge: filters.period || "All Periods",
                text: (
                  <>
                    <b>Campus & Class Coverage:</b> Active slice spans{" "}
                    <b>{fmt(data.campusRegionRecovery.length)}</b> reporting
                    campuses and{" "}
                    <b>{fmt(data.classRecoveryTable.rows.length)}</b> classes
                    {topClassOutstanding ? (
                      <>
                        , with <b>{topClassOutstanding.className}</b> at{" "}
                        <b>{topClassOutstanding.recoveryRatePct}%</b> class
                        recovery rate
                      </>
                    ) : null}
                    .
                  </>
                ),
              },
              {
                tone: k.outstandingAmount > 0 ? "red" : "green",
                badge:
                  topOutstandingCampus && topOutstandingCampus.Outstanding > 0
                    ? `Priority: ${topOutstandingCampus.campus}`
                    : "Collections On Track",
                text: (
                  <>
                    <b>Overdue Escalation Watchlist:</b>{" "}
                    {topOutstandingCampus &&
                    topOutstandingCampus.Outstanding > 0 ? (
                      <>
                        Focus recovery calls on{" "}
                        <b>{topOutstandingCampus.campus}</b> (
                        {formatPKR(topOutstandingCampus.Outstanding)} open)
                        {topClassOutstanding &&
                        topClassOutstanding.outstanding > 0 ? (
                          <>
                            {" "}
                            and <b>{topClassOutstanding.className}</b> (
                            {(
                              100 - topClassOutstanding.recoveryRatePct
                            ).toFixed(1)}
                            % uncollected class gap)
                          </>
                        ) : null}
                        .
                      </>
                    ) : (
                      <>
                        All collectible invoices in the selected slice are
                        settled.
                      </>
                    )}
                  </>
                ),
              },
            ]
        }
      />

      {/* ---------- FORECAST ---------- */}
      <ForecastCard
        forecast={computeSeriesForecast({
          points:
            completeMonths(
              data.monthlyAmountTrend.length >= 2
                ? data.monthlyAmountTrend.map((m) => ({ label: m.period, value: m.recoveryAmount }))
                : fallbackForecastSeries,
            ),
          metricName: "Monthly Fee Recovery",
          unitType: "currency",
          higherIsBetter: true,
          currencyPrefix: "PKR",
          nextPeriodLabel: "Next Month",
        })}
      />

      {/* ---------- NEXT STEPS ---------- */}
      <NextStepsBrief
        title="Fee Recovery Next Steps"
        subtitle={`Priority overdue campus collections, class gaps & voided-invoice audits (${filters.period || "All Periods"})`}
        items={(() => {
          if (isEmpty) return [];
          const items: NextStepItem[] = [];
          if (topOutstandingCampus && topOutstandingCampus.Outstanding > 0) {
            items.push({
              priority: "High",
              action: `Escalate overdue collections at ${topOutstandingCampus.campus}`,
              detail: `Highest unrecovered balance in the current view at ${formatPKR(topOutstandingCampus.Outstanding)} out of ${formatPKR(k.outstandingAmount)} network outstanding.`,
              metricTag: formatPKR(topOutstandingCampus.Outstanding),
            });
          }
          if (topClassOutstanding && topClassOutstanding.outstanding > 0) {
            const topClassLabel =
              topClassOutstanding.className.trim().toLowerCase() === "unknown"
                ? "Unassigned / Legacy Class Records"
                : topClassOutstanding.className;
            items.push({
              priority: topClassOutstanding.recoveryRatePct < 75 ? "High" : "Medium",
              action: `Target fee follow-ups for ${topClassLabel}`,
              detail: `Class recovery stands at ${topClassOutstanding.recoveryRatePct}% with ${formatPKR(topClassOutstanding.outstanding)} uncollected.`,
              metricTag: `${topClassOutstanding.recoveryRatePct}% recovered`,
            });
          }
          if (k.amountVoided > 0) {
            items.push({
              priority: "Watch",
              action: `Audit ${formatPKR(k.amountVoided)} in voided billing adjustments`,
              detail: `Verify authorization logs on cancelled/voided invoices alongside overall ${k.recoveredPercentage}% collection realization.`,
              metricTag: formatPKR(k.amountVoided),
            });
          }
          return items;
        })()}
        methodologyTip="Ranks campuses by largest unrecovered PKR balance, classes with highest outstanding receivables, and voided billing volume."
      />

      {/* ---------- 2. 8 INTERACTIVE FILTER DROPDOWNS (2 ROWS x 4 COLUMNS) ---------- */}
      <div
        className="card"
        aria-busy={loading}
        style={{
          margin: "14px 0",
          padding: "13px 16px",
        }}
      >
        {loading && (
          <div
            className="nx-route-progress"
            role="progressbar"
            aria-label="Updating recovery filters"
          />
        )}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 10,
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <span className="filters-label" style={{ padding: 0 }}>
            <Filter size={16} /> Recovery Filters (Primary: Period, Campus,
            Subsidiary, Status)
          </span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {periodsList.length > 0 && (
              <div className="date-preset-group" role="group" aria-label="Quick period presets">
                <div className="date-preset-pills">
                  <button
                    type="button"
                    className={`date-preset-pill ${filters.period === latestPeriod ? "active" : ""}`}
                    onClick={() => updateFilter("period", latestPeriod)}
                    title={`Latest Period (${latestPeriod})`}
                  >
                    MTD
                  </button>
                  {prevPeriod && (
                    <button
                      type="button"
                      className={`date-preset-pill ${filters.period === prevPeriod ? "active" : ""}`}
                      onClick={() => updateFilter("period", prevPeriod)}
                      title={`Previous Period (${prevPeriod})`}
                    >
                      Prev Mo
                    </button>
                  )}
                  <button
                    type="button"
                    className={`date-preset-pill ${!filters.period ? "active" : ""}`}
                    onClick={() => updateFilter("period", "")}
                    title="All Periods (YTD)"
                  >
                    YTD / All
                  </button>
                </div>
              </div>
            )}
            <button
              type="button"
              className={`more-filters-btn ${showMoreFilters || secondaryActiveCount > 0 ? "active" : ""}`}
              onClick={() => setShowMoreFilters((v) => !v)}
              aria-expanded={showMoreFilters}
            >
              <SlidersHorizontal size={14} />
              <span>More Filters</span>
              {secondaryActiveCount > 0 && (
                <span className="more-filters-badge">{secondaryActiveCount}</span>
              )}
              {showMoreFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {loading && (
              <span className="filter-sync-pill" role="status" aria-live="polite">
                <Loader2 size={13} className="nx-spin" /> Updating…
              </span>
            )}
            {anyFilterActive && (
              <button
                type="button"
                className="btn-ghost"
                onClick={resetAllFilters}
              >
                <RotateCcw size={14} /> Reset all 8 filters
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 10,
          }}
        >
          {/* Primary Row: Period, Campus, Subsidiary, Status */}
          <SearchSelect
            className="select"
            aria-label="Period"
            value={filters.period ?? ""}
            onChange={(e) => updateFilter("period", e.target.value)}
          >
            <option value="">Period: All Periods</option>
            {data.filterOptions.periods.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="Campus"
            value={filters.campus ?? ""}
            onChange={(e) => updateFilter("campus", e.target.value)}
          >
            <option value="">Campus: All Campuses</option>
            {data.filterOptions.campuses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="Subsidiary"
            value={filters.subsidiary ?? ""}
            onChange={(e) => updateFilter("subsidiary", e.target.value)}
          >
            <option value="">Subsidiary: All Subsidiaries</option>
            {data.filterOptions.subsidiaries.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="Status"
            value={filters.status ?? ""}
            onChange={(e) =>
              updateFilter("status", e.target.value as InvoiceStatus | "")
            }
          >
            <option value="">Status: All Statuses</option>
            {data.filterOptions.statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SearchSelect>
        </div>

        {showMoreFilters && (
          <div className="more-filters-panel">
            <SearchSelect
              className="select"
              aria-label="Class"
              value={filters.className ?? ""}
              onChange={(e) => updateFilter("className", e.target.value)}
            >
              <option value="">Class: All Classes</option>
              {data.filterOptions.classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="Name"
              value={filters.studentName ?? ""}
              onChange={(e) => updateFilter("studentName", e.target.value)}
            >
              <option value="">Name: All Students</option>
              {data.filterOptions.names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="Applying_Transaction"
              value={filters.applyingTransaction ?? ""}
              onChange={(e) =>
                updateFilter("applyingTransaction", e.target.value)
              }
            >
              <option value="">Applying_Transaction: All Channels</option>
              {data.filterOptions.applyingTransactions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="Item"
              value={filters.item ?? ""}
              onChange={(e) => updateFilter("item", e.target.value)}
            >
              <option value="">Item: All Fee Items</option>
              {data.filterOptions.items.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </SearchSelect>
          </div>
        )}
      </div>

      {/* ---------- 3. 6 KPI SCORECARDS ---------- */}
      <div className="kpi-grid recovery-kpi-grid">
        <KpiCard
          index={0}
          label="Total No. of Invoices"
          value={k.totalInvoices}
          icon="book"
          hint={`${fmt(k.totalPaidInvoices)} paid in full`}
          comparison={allPeriods ? undefined : totalInvoicesComp}
        />
        <KpiCard
          index={1}
          label="Billed Amount (PKR)"
          value={k.billedAmount}
          icon="calculator"
          variant="featured"
          hint={formatPKR(k.billedAmount)}
          comparison={allPeriods ? undefined : billedComp}
        />
        <KpiCard
          index={2}
          label="Total Recovered Amount"
          value={k.totalRecoveredAmount}
          icon="wallet"
          variant="gold"
          hint={formatPKR(k.totalRecoveredAmount)}
          comparison={allPeriods ? undefined : recoveredComp}
        />
        <KpiCard
          index={3}
          label="Recovered Percentage"
          value={k.recoveredPercentage}
          format="pct"
          icon="percent"
          progress={k.recoveredPercentage}
          hint="Of gross collectible (before concessions)"
          comparison={allPeriods ? undefined : recoveredPctComp}
        />
        <KpiCard
          index={4}
          label="Outstanding Amount"
          value={k.outstandingAmount}
          icon="bell"
          hint={formatPKR(k.outstandingAmount)}
          comparison={allPeriods ? undefined : outstandingComp}
        />
        <KpiCard
          index={5}
          label="Amount Voided"
          value={k.amountVoided}
          icon="badge"
          hint={formatPKR(k.amountVoided)}
          comparison={allPeriods ? undefined : voidedComp}
        />
      </div>

      {/* ---------- 4. CHARTS & TABLES ---------- */}
      {isEmpty ? (
        <div style={{ marginTop: 14 }}>
          <NoDataState message="No data available" />
        </div>
      ) : (
        <>
          {/* CHART 1 (FULL WIDTH): Monthly Amount Trend and Distribution by Inv. Status */}
          <StorySection
            step={1}
            title="Monthly Amount Trend and Distribution by Inv. Status"
            question="How do monthly Billed Amount, Recovery Amount, and Outstanding Amount compare over time?"
            decision="Accelerate follow-ups in months where the Outstanding Amount line diverges from Billed bars."
          >
            <Card
              title={`Collection Realization at ${k.recoveredPercentage}% (${formatPKR(k.totalRecoveredAmount)} Recovered vs ${formatPKR(k.outstandingAmount)} Open)`}
              sub="Billed Amount (bars), Recovery Amount (bars), and Outstanding Amount (trend line) in PKR"
              decision="Prioritize collection calls on billing periods where the red Outstanding line remains elevated."
            >
              <div style={{ width: "100%", height: 300 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <ComposedChart
                    data={data.monthlyAmountTrend}
                    margin={{ top: 20, right: 20, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      stroke={INK.grid}
                      strokeDasharray="3 6"
                    />
                    <XAxis
                      dataKey="period"
                      stroke={INK.muted}
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke={INK.muted}
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${(Number(v) / 1_000_000).toFixed(1)}M`}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="tip">
                            <div className="tip-title">{label}</div>
                            {payload.map((entry) => (
                              <div key={entry.name} className="tip-row">
                                <span>{entry.name}</span>
                                <b className="num">
                                  PKR{" "}
                                  {Number(entry.value ?? 0).toLocaleString("en-US")}
                                </b>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="billedAmount"
                      name="Billed Amount"
                      fill={CHART[2]}
                      radius={[6, 6, 0, 0]}
                      barSize={18}
                    />
                    <Bar
                      dataKey="recoveryAmount"
                      name="Recovery Amount"
                      fill={CHART[0]}
                      radius={[6, 6, 0, 0]}
                      barSize={18}
                    />
                    <Line
                      type="monotone"
                      dataKey="outstandingAmount"
                      name="Outstanding Amount"
                      stroke={CHART[3]}
                      strokeWidth={3}
                      dot={{ r: 4, fill: "#fff", stroke: CHART[3], strokeWidth: 2 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="legend" style={{ justifyContent: "center" }}>
                <span className="legend-item">
                  <span className="swatch" style={{ background: CHART[2] }} />
                  Billed Amount
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ background: CHART[0] }} />
                  Recovery Amount
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ background: CHART[3] }} />
                  Outstanding Amount (Line)
                </span>
              </div>
            </Card>
          </StorySection>

          {/* CHART 2 (FULL WIDTH + SIDE KPI): Monthly No. of Invoices and Distribution by Inv. Status */}
          <StorySection
            step={2}
            title="Monthly No. of Invoices and Distribution by Inv. Status"
            question="Volume of Paid In Full, Open, Rejected, and Voided invoices against total Invoice_Number"
            decision="Convert open and rejected challans before term closing."
          >
            <div className="grid-2">
              <Card
                title={`${fmt(k.totalPaidInvoices)} of ${fmt(k.totalInvoices)} Invoices Settled in Full (${k.totalInvoices > 0 ? ((k.totalPaidInvoices / k.totalInvoices) * 100).toFixed(1) : 0}%)`}
                sub="Bars: Paid In Full, Open, Rejected, Voided · Line: Invoice_Number"
                decision="Follow up on open and rejected fee challans before monthly billing cutoffs."
              >
                <div style={{ width: "100%", height: 290 }}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                    <ComposedChart
                      data={data.monthlyInvoiceTrend}
                      margin={{ top: 18, right: 16, left: -6, bottom: 4 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke={INK.grid}
                        strokeDasharray="3 6"
                      />
                      <XAxis
                        dataKey="period"
                        stroke={INK.muted}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke={INK.muted}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (!active || !payload?.length) return null;
                          return (
                            <div className="tip">
                              <div className="tip-title">{label}</div>
                              {payload.map((entry) => (
                                <div key={entry.name} className="tip-row">
                                  <span>{entry.name}</span>
                                  <b className="num">
                                    {Number(entry.value ?? 0).toLocaleString(
                                      "en-US",
                                    )}
                                  </b>
                                </div>
                              ))}
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="paidInFull"
                        name="No. of Paid In Full Invoices"
                        stackId="inv"
                        fill={CHART[0]}
                        barSize={22}
                      />
                      <Bar
                        dataKey="openInvoices"
                        name="No. of open invoices"
                        stackId="inv"
                        fill={CHART[1]}
                        barSize={22}
                      />
                      <Bar
                        dataKey="rejectedInvoices"
                        name="No. of Rejected Invoices"
                        stackId="inv"
                        fill={CHART[3]}
                        barSize={22}
                      />
                      <Bar
                        dataKey="voidedInvoices"
                        name="No. of Voided Invoices"
                        stackId="inv"
                        fill={CHART[5]}
                        radius={[5, 5, 0, 0]}
                        barSize={22}
                      />
                      <Line
                        type="monotone"
                        dataKey="Invoice_Number"
                        name="Invoice_Number"
                        stroke={CHART[2]}
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: CHART[2] }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <div className="legend" style={{ justifyContent: "center" }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    Paid In Full
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[1] }} />
                    Open Invoices
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[3] }} />
                    Rejected
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[5] }} />
                    Voided
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[2] }} />
                    Invoice_Number (Line)
                  </span>
                </div>
              </Card>

              <Card
                title="Paid Invoices Scorecard"
                sub="Settled challans across selected filters"
                decision="Encourage parents to pay via 1Link / KuickPay for instant challan reconciliation."
              >
                <KpiCard
                  index={0}
                  label="Total Paid Invoices"
                  value={k.totalPaidInvoices}
                  icon="badge"
                  variant="featured"
                  hint={`Out of ${fmt(k.totalInvoices)} total invoices generated`}
                  progress={
                    k.totalInvoices > 0
                      ? (k.totalPaidInvoices / k.totalInvoices) * 100
                      : 0
                  }
                  comparison={allPeriods ? undefined : paidInvoicesComp}
                />
                <div style={{ marginTop: 14 }}>
                  <Insight>
                    <b>{fmt(k.totalPaidInvoices)}</b> invoices are{" "}
                    <b>Paid In Full</b>, representing{" "}
                    <b>
                      {k.totalInvoices > 0
                        ? ((k.totalPaidInvoices / k.totalInvoices) * 100).toFixed(1)
                        : 0}
                      %
                    </b>{" "}
                    of total invoice count.
                  </Insight>
                  <Insight>
                    Digital payment channels (<b>HBL KuickPay</b> &{" "}
                    <b>1Link / 1Bill</b>) account for the fastest same-day
                    settlements.
                  </Insight>
                </div>
              </Card>
            </div>
          </StorySection>

          {/* 2-COLUMN ROW: Distribution of Amount by Status & Campus & Region by Recovery Status */}
          <StorySection
            step={3}
            title="Status & Regional Campus Breakdown"
            question="How is billed value distributed by invoice status and across campuses?"
            decision="Dispatch regional finance recovery teams to campuses with the largest outstanding bars."
          >
            <div className="grid-2-even stretch-row">
              <Card
                className="fill recovery-status-donut-card"
                title={`Paid In Full Accounts for ${k.recoveredPercentage}% of Gross Collectible Value (Before Concessions)`}
                sub="Share of billed PKR by invoice settlement status"
                decision="Audit voided and rejected challans to prevent revenue leakage."
              >
                <Donut
                  data={data.statusAmountDistribution.map((d) => ({
                    name: d.name,
                    value: d.value,
                  }))}
                  colors={[CHART[0], CHART[1], CHART[5], CHART[3]]}
                  centerLabel="Total Billed PKR"
                  unit="PKR"
                  height={340}
                />
              </Card>

              <Card
                className="fill"
                title={
                  topOutstandingCampus && topOutstandingCampus.Outstanding > 0
                    ? `${topOutstandingCampus.campus} Carries Highest Open Balance (${formatPKR(topOutstandingCampus.Outstanding)})`
                    : "Campus & Region by Recovery Status"
                }
                sub="Recovered vs. Outstanding amount by campus & region"
                decision={
                  topOutstandingCampus && topOutstandingCampus.Outstanding > 0
                    ? `Deploy dedicated fee recovery follow-up at ${topOutstandingCampus.campus} (${topOutstandingCampus.region}).`
                    : "Maintain campus-level fee collection follow-ups."
                }
                right={
                  <TopAllToggle
                    total={sortedCampusRecovery.length}
                    limit={10}
                    showAll={showAllCampuses}
                    onToggle={setShowAllCampuses}
                  />
                }
              >
                {sortedCampusRecovery.length === 0 ? (
                  <NoDataState height={210} />
                ) : (
                  <div
                    className={
                      showAllCampuses && sortedCampusRecovery.length > 10
                        ? "chart-scroll-y is-capped"
                        : "chart-scroll-y"
                    }
                  >
                    <div
                      style={{
                        width: "100%",
                        minWidth: 0,
                        height: visibleCampusRecovery.length * 32 + 44,
                      }}
                    >
                      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                        <BarChart
                          data={visibleCampusRecovery}
                          layout="vertical"
                          margin={{ top: 6, right: 44, left: 4, bottom: 4 }}
                        >
                          <CartesianGrid
                            horizontal={false}
                            stroke={INK.grid}
                            strokeDasharray="3 6"
                          />
                          <XAxis
                            type="number"
                            stroke={INK.muted}
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(v) =>
                              `${(Number(v) / 1_000_000).toFixed(1)}M`
                            }
                          />
                          <YAxis
                            type="category"
                            dataKey="label"
                            stroke={INK.soft}
                            width={184}
                            interval={0}
                            tickLine={false}
                            axisLine={false}
                            tick={
                              <MultiLineYAxisTick
                                maxCharsPerLine={23}
                                maxLines={2}
                                fontSize={12}
                              />
                            }
                          />
                          <Tooltip
                            content={({ active, payload, label }) => {
                              if (!active || !payload?.length) return null;
                              const row = payload[0]?.payload;
                              const fullTitle = row?.campus
                                ? `${row.campus} (${row.region})`
                                : label;
                              return (
                                <div className="tip">
                                  <div className="tip-title">{fullTitle}</div>
                                  {payload.map((entry) => (
                                    <div key={entry.name} className="tip-row">
                                      <span>{entry.name}</span>
                                      <b className="num">
                                        PKR{" "}
                                        {Number(entry.value ?? 0).toLocaleString(
                                          "en-US",
                                        )}
                                      </b>
                                    </div>
                                  ))}
                                </div>
                              );
                            }}
                          />
                          <Bar
                            dataKey="Recovered"
                            stackId="a"
                            fill={CHART[0]}
                            barSize={14}
                          />
                          <Bar
                            dataKey="Outstanding"
                            stackId="a"
                            fill={CHART[1]}
                            barSize={14}
                          />
                          <Bar
                            dataKey="Voided"
                            stackId="a"
                            fill={CHART[3]}
                            radius={[0, 6, 6, 0]}
                            barSize={14}
                          >
                            <LabelList
                              dataKey="Recovered"
                              position="right"
                              formatter={(v: unknown) => {
                                const n = Number(v ?? 0);
                                if (n === 0) return "0";
                                return n >= 1_000_000
                                  ? `${(n / 1_000_000).toFixed(1)}M`
                                  : `${(n / 1_000).toFixed(0)}K`;
                              }}
                              style={{
                                fill: INK.soft,
                                fontSize: 12,
                                fontWeight: 700,
                              }}
                            />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
                <div className="legend" style={{ justifyContent: "center" }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    Recovered
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[1] }} />
                    Outstanding
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[3] }} />
                    Voided
                  </span>
                </div>
              </Card>
            </div>
          </StorySection>

          {/* 2-COLUMN ROW: Recovery status by Class Table + Fine Amount By Region & Campus */}
          <StorySection
            step={4}
            title="Class-Level Recovery & Late Fine Analysis"
            question="Which classes carry outstanding balances and where are late fines concentrated?"
            decision="Coordinate class-teacher reminders in classes with low recovery rates to avoid late-fee accumulation."
          >
            <div className="grid-2-even stretch-row">
              <div className="op-col-match-wrap">
                <Card
                  className="op-col-tall"
                  title={
                    topClassOutstanding && topClassOutstanding.outstanding > 0
                      ? `${topClassOutstanding.className.trim().toLowerCase() === "unknown" ? "Unassigned / Legacy Class Records" : topClassOutstanding.className} Carries Highest Class Balance (${formatPKR(topClassOutstanding.outstanding)} Open)`
                      : "Recovery status by Class"
                  }
                  sub="Class-wise Recovered and Outstanding amounts with Grand Total"
                  decision="Engage class coordinators to send fee reminders to overdue student cohorts."
                >
                  <div className="table-wrap mobile-cards">
                    <table className="table compact-4col">
                      <colgroup>
                        <col style={{ width: "38%" }} />
                        <col style={{ width: "22%" }} />
                        <col style={{ width: "22%" }} />
                        <col style={{ width: "18%" }} />
                      </colgroup>
                      <thead>
                        <tr>
                          <th>Class</th>
                          <th className="r">Recovered (PKR)</th>
                          <th className="r">Outstanding (PKR)</th>
                          <th className="r">Recovery %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.classRecoveryTable.rows.map((row) => {
                          const isUnknownClass =
                            row.className.trim().toLowerCase() === "unknown";
                          const displayClassName = isUnknownClass
                            ? "Unassigned / Legacy Class Records"
                            : row.className;
                          return (
                            <tr key={row.className}>
                              <td className="mobile-primary" data-label="Class">
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                  <b>{displayClassName}</b>
                                  {isUnknownClass && (
                                    <InfoTooltip
                                      title="Unassigned / Legacy Class Records"
                                      whatItShows="Historical student ledger entries without a mapped class tag in the source system; all PKR totals remain included."
                                      howCalculated="Sum of Recovered and Outstanding PKR for fee invoices whose source Class field is blank or unmapped."
                                    />
                                  )}
                                </span>
                              </td>
                              <td className="r num" style={{ color: "var(--good)" }} data-label="Recovered (PKR)">
                                <b>{fmt(row.recovered)}</b>
                              </td>
                              <td className="r num" style={{ color: "var(--bad)" }} data-label="Outstanding (PKR)">
                                {fmt(row.outstanding)}
                              </td>
                              <td className="r num" data-label="Recovery %">{row.recoveryRatePct}%</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr
                          style={{
                            background: "var(--gold-100)",
                            fontWeight: 800,
                          }}
                        >
                          <td className="mobile-primary" style={{ color: "var(--ink)" }} data-label="Class">
                            <b>Grand total</b>
                          </td>
                          <td className="r num" style={{ color: "var(--good)" }} data-label="Recovered (PKR)">
                            <b>{fmt(data.classRecoveryTable.grandTotal.recovered)}</b>
                          </td>
                          <td className="r num" style={{ color: "var(--bad)" }} data-label="Outstanding (PKR)">
                            <b>
                              {fmt(data.classRecoveryTable.grandTotal.outstanding)}
                            </b>
                          </td>
                          <td className="r num" style={{ color: "var(--ink)" }} data-label="Recovery %">
                            <b>
                              {data.classRecoveryTable.grandTotal.recoveryRatePct}%
                            </b>
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </Card>
              </div>

              <Card
                title={
                  topFineCampus
                    ? `${topFineCampus.campus} Leads Late Fee Surcharges (PKR ${fmt(topFineCampus.fineAmount)})`
                    : "Fine Amount By Region & Campus"
                }
                sub="Late fee surcharges levied by campus and region (PKR)"
                decision="Send automated early-reminder SMS 5 days before due dates to reduce late-payment friction."
              >
                <BarList
                  rows={data.fineByRegionCampus.map((r) => ({
                    label: r.label,
                    value: r.fineAmount,
                    title: `${r.campus} (${r.region}): PKR ${fmt(r.fineAmount)}`,
                  }))}
                  color="var(--c2)"
                />
                <Insight>
                  Late fee fines total{" "}
                  <b>
                    PKR{" "}
                    {fmt(
                      data.fineByRegionCampus.reduce(
                        (s, r) => s + r.fineAmount,
                        0,
                      ),
                    )}
                  </b>{" "}
                  across all campuses in the selected period.
                </Insight>
              </Card>
            </div>
          </StorySection>

          {/* FULL-WIDTH BOTTOM TABLE: Student Summary Table */}
          <StorySection
            step={5}
            title="Student Summary Table"
            question="Invoice-level student fee recovery ledger"
          >
            <Card
              className="student-summary-card"
              title="Student Summary Table"
              sub={`Showing ${searchedStudents.length} matching records`}
              right={
                <div className="student-summary-search">
                  <Search
                    size={15}
                    style={{ color: "var(--muted)", flexShrink: 0 }}
                  />
                  <input
                    type="search"
                    value={tableSearch}
                    onChange={(e) => {
                      setTableSearch(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Search student, admission no, campus..."
                    aria-label="Search student summary table"
                    className="student-summary-search-input"
                  />
                </div>
              }
            >
              <div className="table-wrap wide-table mobile-cards">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Admission No.</th>
                      <th>Name</th>
                      <th>Subsidiary</th>
                      <th>Campus</th>
                      <th>Class</th>
                      <th>Status</th>
                      <th className="r">Amount (PKR)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedStudents.map((row, idx) => (
                      <tr key={`${row.admissionNo}-${row.period}-${idx}`}>
                        <td className="num" data-label="Admission No.">
                          <b>{row.admissionNo}</b>
                        </td>
                        <td className="mobile-primary" data-label="Name">
                          <b>{row.name}</b>
                        </td>
                        <td data-label="Subsidiary">{row.subsidiary}</td>
                        <td data-label="Campus">{row.campus}</td>
                        <td data-label="Class">{row.className}</td>
                        <td data-label="Status">{statusBadge(row.status)}</td>
                        <td className="r num" data-label="Amount (PKR)">
                          <b>{fmt(row.amount)}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pager student-summary-pager">
                <span className="student-summary-pager-meta">
                  Showing{" "}
                  {searchedStudents.length === 0 ? 0 : page * pageSize + 1}–
                  {Math.min((page + 1) * pageSize, searchedStudents.length)} of{" "}
                  {fmt(searchedStudents.length)} student invoices
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                >
                  Prev
                </button>
                <span>
                  Page {page + 1} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                >
                  Next
                </button>
              </div>
            </Card>
          </StorySection>
        </>
      )}

      <p className="footnote">
        <Sparkles size={12} style={{ verticalAlign: "-1px" }} /> NSE Business
        Intelligence · {activeScopeText} · Sample Data
      </p>
    </>
  );
}

