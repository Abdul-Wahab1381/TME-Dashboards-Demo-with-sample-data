"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { DataNotes } from "@/components/ui/DataNotice";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Loader2,
  MessageSquareWarning,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Donut } from "@/components/charts/Charts";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import DatePresetBar from "@/components/ui/DatePresetBar";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import InfoTooltip from "@/components/ui/InfoTooltip";
import { KpiDeltaRow } from "@/components/ui/KpiCard";
import StorySection, { Card, Insight } from "@/components/ui/StorySection";
import TableSearch, { TableSearchEmpty } from "@/components/ui/TableSearch";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { authFetch } from "@/lib/auth-fetch";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import { blockPoints, computeSeriesForecast, type ForecastPoint } from "@/lib/forecast";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { resolveTooltipMeta } from "@/lib/tooltip-registry";
import { buildDateUrlEntries, replaceUrlParams } from "@/lib/url-filters";
import type {
  FeedbackCountRow,
  ParentConcernDashboardData,
  ParentConcernFilterParams,
} from "@/lib/data/parent-concern/types";
import { fmt } from "@/lib/format";
import { CHART, INK } from "@/lib/theme";

function RankedCountTable({
  label,
  rows,
  searchable = false,
}: {
  label: string;
  rows: FeedbackCountRow[];
  searchable?: boolean;
}) {
  const [query, setQuery] = useState("");
  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !rows) return rows ?? [];
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) || String(r.count).includes(q),
    );
  }, [rows, query]);

  if (!rows || rows.length === 0) {
    return <div className="empty">No Data</div>;
  }
  const total = filteredRows.reduce((s, r) => s + r.count, 0);
  const maxVal = Math.max(1, ...rows.map((r) => r.count));
  const isShort = filteredRows.length <= 6;

  return (
    <>
      {searchable && (
        <TableSearch
          value={query}
          onChange={setQuery}
          placeholder={`Search ${label.toLowerCase()}...`}
          totalCount={rows.length}
          filteredCount={filteredRows.length}
        />
      )}
      {filteredRows.length === 0 ? (
        <TableSearchEmpty query={query} onClear={() => setQuery("")} />
      ) : (
        <div
          className={[
            "table-wrap",
            filteredRows.length > 12 ? "desktop-scroll" : "",
            isShort ? "short-table-wrap" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <table className={isShort ? "table short-paired-table" : "table"}>
            <thead>
              <tr>
                <th>{label}</th>
                <th className="r">No. of Feedback</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, idx) => (
                <tr key={`${row.name}-${idx}`}>
                  <td>
                    <b>{row.name}</b>
                    <div className="inline-bar-track">
                      <span
                        className="inline-bar-fill"
                        style={{
                          width: `${(row.count / maxVal) * 100}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td className="r num">
                    <b>{fmt(row.count)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: "var(--gold-100)", fontWeight: 800 }}>
                <td>
                  <b>Grand total</b>
                </td>
                <td className="r num">
                  <b>{fmt(total)}</b>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}

export default function ParentConcernDashboard({
  initialData,
  initialFilters,
  defaultDateRange,
  fullDateRange,
  fallbackForecastSeries = [],
}: {
  initialData: ParentConcernDashboardData;
  initialFilters?: ParentConcernFilterParams;
  defaultDateRange?: { startDate: string; endDate: string };
  fullDateRange?: { startDate: string; endDate: string };
  fallbackForecastSeries?: ForecastPoint[];
}) {
  const effectiveDefaultRange = defaultDateRange ?? initialData.meta.dateRange;
  const effectiveFullRange = fullDateRange ?? initialData.meta.dateRange;

  const [filters, setFilters] = useState<ParentConcernFilterParams>(() => ({
    regionCode: initialFilters?.regionCode,
    clusterName: initialFilters?.clusterName,
    provinceName: initialFilters?.provinceName,
    campusCityName: initialFilters?.campusCityName,
    campusName: initialFilters?.campusName,
    feedbackName: initialFilters?.feedbackName,
    riskStatus: initialFilters?.riskStatus,
    startDate: initialFilters?.startDate ?? effectiveDefaultRange.startDate,
    endDate: initialFilters?.endDate ?? effectiveDefaultRange.endDate,
  }));
  const [data, setData] = useState<ParentConcernDashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(
    initialData.meta.error ?? null,
  );
  const [feedbackSearch, setFeedbackSearch] = useState("");
  const [showMoreFilters, setShowMoreFilters] = useState(() =>
    Boolean(
      initialFilters?.clusterName ||
        initialFilters?.provinceName ||
        initialFilters?.campusCityName ||
        initialFilters?.feedbackName,
    ),
  );
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  function syncUrl(next: ParentConcernFilterParams) {
    const dateParams = buildDateUrlEntries({
      startDate: next.startDate,
      endDate: next.endDate,
      defaultRange: effectiveDefaultRange,
      fullRange: effectiveFullRange,
    });
    replaceUrlParams({
      regionCode: next.regionCode,
      campusName: next.campusName,
      riskStatus: next.riskStatus,
      clusterName: next.clusterName,
      provinceName: next.provinceName,
      campusCityName: next.campusCityName,
      feedbackName: next.feedbackName,
      ...dateParams,
    });
  }

  const filteredFeedbackRows = useMemo(() => {
    const q = feedbackSearch.trim().toLowerCase();
    if (!q) return data.feedbackRows;
    return data.feedbackRows.filter(
      (row) =>
        row.remarks.toLowerCase().includes(q) ||
        row.feedbackType.toLowerCase().includes(q) ||
        row.cluster.toLowerCase().includes(q) ||
        row.province.toLowerCase().includes(q) ||
        row.city.toLowerCase().includes(q) ||
        row.campus.toLowerCase().includes(q) ||
        row.riskStatus.toLowerCase().includes(q) ||
        row.dateLabel.toLowerCase().includes(q),
    );
  }, [data.feedbackRows, feedbackSearch]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function applyFilters(next: ParentConcernFilterParams) {
    setFilters(next);
    syncUrl(next);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setLoading(true);
    setFetchError(null);
    try {
      const qs = new URLSearchParams();
      if (next.regionCode) qs.set("regionCode", next.regionCode);
      if (next.clusterName) qs.set("clusterName", next.clusterName);
      if (next.provinceName) qs.set("provinceName", next.provinceName);
      if (next.startDate) qs.set("startDate", next.startDate);
      if (next.endDate) qs.set("endDate", next.endDate);
      if (next.campusCityName) qs.set("campusCityName", next.campusCityName);
      if (next.campusName) qs.set("campusName", next.campusName);
      if (next.feedbackName) qs.set("feedbackName", next.feedbackName);
      if (next.riskStatus) qs.set("riskStatus", next.riskStatus);

      const res = await authFetch(
        `/api/dashboards/parent-concern?${qs.toString()}`,
        { cache: "no-store", signal: controller.signal },
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = (await res.json()) as ParentConcernDashboardData;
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

  function updateField<K extends keyof ParentConcernFilterParams>(
    key: K,
    value: ParentConcernFilterParams[K],
  ) {
    applyFilters({ ...filters, [key]: value || undefined });
  }

  function resetAll() {
    applyFilters({
      startDate: effectiveDefaultRange.startDate,
      endDate: effectiveDefaultRange.endDate,
    });
    setFeedbackSearch("");
    replaceUrlParams({});
  }

  const isEmpty = data.kpi.totalFeedback === 0;
  const topFeedbackType = data.byType[0];
  const topConcernCampus = data.byCampus[0];
  const topRiskStatus = data.byRiskStatus[0];
  const peakFeedbackDay = [...data.dailyTrend].sort(
    (a, b) => b.count - a.count,
  )[0];
  const highRiskCount =
    data.byRiskStatus.find((r) => r.name === "High")?.count ?? 0;
  const mediumRiskCount =
    data.byRiskStatus.find((r) => r.name === "Medium")?.count ?? 0;
  const feedbackComp = buildKpiComparison({
    current: data.kpi.totalFeedback,
    previous: data.kpi.previousFeedback,
    polarity: "down",
    periodLabel: "vs prior period",
  });

  const secondaryActiveCount = [
    filters.clusterName,
    filters.provinceName,
    filters.campusCityName,
    filters.feedbackName,
  ].filter(Boolean).length;

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          Student Dashboards / <b>Parent Concern Dashboard Analysis</b>
        </div>
        <div className="topbar-right">
          <DataStatusBadge
            hasData={!isEmpty}
            projectId={data.meta.projectId}
          />
          <span className="badge">
            <Clock size={13} /> Data updated till {data.meta.updatedTill} ·{" "}
            {data.meta.refreshRule}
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
            onClick={() => applyFilters(filters)}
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
          <div className="hero-kicker">
            Parent Relations · Quality Assurance & Feedback Resolution
          </div>
          <h1>Parent Concern Dashboard Analysis</h1>
          <p className="hero-lead">
            {isEmpty ? (
              <>
                No data available for the selected criteria. Reset or adjust
                filters below to inspect sample data parent visiting feedback
                records.
              </>
            ) : (
              <>
                Logged <b>{fmt(data.kpi.totalFeedback)}</b> parent feedback
                cases across the selected window (
                {data.meta.dateRange.startDate} → {data.meta.dateRange.endDate}
                ), with <b>{fmt(highRiskCount)}</b> high-risk and{" "}
                <b>{fmt(mediumRiskCount)}</b> medium-risk items.
              </>
            )}
          </p>
          <div className="hero-tags">
            <span className="hero-tag">
              <MessageSquareWarning size={15} /> Total Feedback{" "}
              <b>{fmt(data.kpi.totalFeedback)}</b>
            </span>
            <span className="hero-tag">
              <ShieldCheck size={15} /> Comparison{" "}
              <b>
                {data.kpi.deltaPct >= 0
                  ? `+${data.kpi.deltaPct}%`
                  : `${data.kpi.deltaPct}%`}{" "}
                vs. prior period
              </b>
            </span>
          </div>
        </div>

        <div className="hero-points">
          <div className="hero-point">
            <ShieldCheck size={18} />
            <div>
              <b>
                Top Feedback Category:{" "}
                {topFeedbackType
                  ? `${topFeedbackType.name} (${fmt(topFeedbackType.count)})`
                  : "—"}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {topFeedbackType
                  ? `Accounts for ${topFeedbackType.sharePct}% of total logged parent concerns.`
                  : "No data available for the selected criteria."}
              </div>
            </div>
          </div>
          <div className="hero-point">
            <MessageSquareWarning size={18} />
            <div>
              <b>
                Primary Campus Concentration:{" "}
                {topConcernCampus
                  ? `${topConcernCampus.name} (${fmt(topConcernCampus.count)})`
                  : "—"}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {isEmpty
                  ? "No data available for the selected criteria."
                  : `${fmt(highRiskCount)} High risk · ${fmt(mediumRiskCount)} Medium risk cases logged.`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 2-MINUTE EXECUTIVE BRIEF ---------- */}
      <ExecutiveBrief
        title="Parent Concern Executive Brief — 2-Minute Summary"
        subtitle={`Live Service Hub visiting feedback & risk escalation synthesis (${data.meta.dateRange.startDate || "Start"} → ${data.meta.dateRange.endDate || "End"})`}
        items={
          isEmpty
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Cases",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Clear
                      active region, cluster, campus, or risk filters to inspect
                      live parent feedback records.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: data.kpi.deltaPct <= 0 ? "green" : "amber",
                  badge: `${data.kpi.deltaPct >= 0 ? `+${data.kpi.deltaPct}%` : `${data.kpi.deltaPct}%`} vs Prior`,
                  text: (
                    <>
                      <b>Feedback Volume Trend:</b>{" "}
                      <b>{fmt(data.kpi.totalFeedback)}</b> parent concern cases
                      logged in current period compared to{" "}
                      <b>{fmt(data.kpi.previousFeedback)}</b> in the prior
                      comparison window.
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: topFeedbackType
                    ? `${topFeedbackType.sharePct}% Top Type`
                    : "Category Split",
                  text: (
                    <>
                      <b>Category & Regional Standing:</b>{" "}
                      <b>{topFeedbackType?.name ?? "N/A"}</b> is the #1 feedback
                      category (<b>{fmt(topFeedbackType?.count ?? 0)}</b> cases)
                      across <b>{fmt(data.byCampus.length)}</b> reporting
                      campuses.
                    </>
                  ),
                },
                {
                  tone: highRiskCount > 0 ? "red" : "amber",
                  badge: `${fmt(highRiskCount)} High · ${fmt(mediumRiskCount)} Med Risk`,
                  text: (
                    <>
                      <b>Campus Escalation Watchlist:</b>{" "}
                      {topConcernCampus ? (
                        <>
                          <b>{topConcernCampus.name}</b> has the highest case
                          concentration (<b>{fmt(topConcernCampus.count)}</b>{" "}
                          cases · <b>{topConcernCampus.sharePct}%</b>) — review
                          open remarks with campus leadership.
                        </>
                      ) : (
                        <>Monitor high and medium risk parent concerns.</>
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
          // weekly blocks; with only a handful of cases a projection is noise, so say so instead
          points:
            data.dailyTrend.length >= 14
              ? blockPoints(data.dailyTrend.map((d) => ({ label: d.label, value: d.count })), 7)
              : fallbackForecastSeries,
          metricName: "Parent concerns per week",
          unitType: "count",
          higherIsBetter: false,
          nextPeriodLabel: "Next 7 days",
          unavailableReason:
            data.dailyTrend.reduce((a, d) => a + d.count, 0) < 30
              ? `Too few cases in this period (${data.dailyTrend.reduce((a, d) => a + d.count, 0)}) for a reliable forecast. Choose a longer date range.`
              : undefined,
        })}
      />

      {/* ---------- NEXT STEPS ---------- */}
      <NextStepsBrief
        title="Parent Concern Next Steps"
        subtitle="Priority high-risk callbacks, campus escalation queues & top recurring complaint fixes"
        items={(() => {
          if (isEmpty) return [];
          const items: NextStepItem[] = [];
          if (highRiskCount > 0) {
            items.push({
              priority: "High",
              action: `Escalate ${fmt(highRiskCount)} High-Risk parent concerns for 24-hour callback`,
              detail: `${fmt(highRiskCount)} High-Risk and ${fmt(mediumRiskCount)} Medium-Risk cases logged across ${fmt(data.byCampus.length)} reporting campuses.`,
              metricTag: `${fmt(highRiskCount)} high-risk`,
            });
          }
          if (topConcernCampus) {
            items.push({
              priority: "High",
              action: `Review repeat concern log with ${topConcernCampus.name} leadership`,
              detail: `Highest campus complaint concentration (${fmt(topConcernCampus.count)} cases · ${topConcernCampus.sharePct}% of selected total).`,
              metricTag: `${fmt(topConcernCampus.count)} cases`,
            });
          }
          if (topFeedbackType) {
            items.push({
              priority: "Medium",
              action: `Address root cause of top complaint category (${topFeedbackType.name})`,
              detail: `${topFeedbackType.name} accounts for ${topFeedbackType.sharePct}% (${fmt(topFeedbackType.count)} cases) of all parent feedback in this window.`,
              metricTag: `${topFeedbackType.sharePct}% share`,
            });
          }
          return items;
        })()}
        methodologyTip="Prioritizes High-Risk parent cases requiring 24-hour callbacks, the campus with highest case concentration, and the top recurring complaint category."
      />

      {/* ---------- 1. 8 INTERACTIVE FILTERS (4 PRIMARY + MORE FILTERS COLLAPSE) ---------- */}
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
            aria-label="Updating parent concern filters"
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
            <Filter size={16} /> Parent Concern Filters
          </span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <DatePresetBar
              startDate={filters.startDate}
              endDate={filters.endDate}
              anchorDate={effectiveFullRange.endDate || data.meta.updatedTill}
              defaultRange={effectiveFullRange}
              onSelectRange={({ startDate, endDate }) =>
                applyFilters({ ...filters, startDate, endDate })
              }
            />
            <button
              type="button"
              className={`more-filters-btn ${showMoreFilters || secondaryActiveCount > 0 ? "active" : ""}`}
              onClick={() => setShowMoreFilters((v) => !v)}
              aria-expanded={showMoreFilters}
            >
              <SlidersHorizontal size={14} />
              <span>More Filters</span>
              {secondaryActiveCount > 0 && (
                <span className="more-filters-badge num">
                  {secondaryActiveCount}
                </span>
              )}
              {showMoreFilters ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {loading && (
              <span className="filter-sync-pill" role="status" aria-live="polite">
                <Loader2 size={13} className="nx-spin" /> Updating…
              </span>
            )}
            <button type="button" className="btn-ghost" onClick={resetAll}>
              <RotateCcw size={14} /> Reset all 8 filters
            </button>
          </div>
        </div>

        {/* Primary Filters Row (4 Essential Controls: Date Range, RegionCode, CampusName, RiskStatus) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 10,
          }}
        >
          <div className="date-range-pair" style={{ gridColumn: "span 2" }}>
            <input
              type="date"
              className="select date-input"
              aria-label="Start Date"
              value={filters.startDate ?? ""}
              onChange={(e) => updateField("startDate", e.target.value)}
            />
            <input
              type="date"
              className="select date-input"
              aria-label="End Date"
              value={filters.endDate ?? ""}
              onChange={(e) => updateField("endDate", e.target.value)}
            />
          </div>

          <SearchSelect
            className="select"
            aria-label="RegionCode"
            value={filters.regionCode ?? ""}
            onChange={(e) => updateField("regionCode", e.target.value)}
          >
            <option value="">RegionCode: All Regions</option>
            {data.filterOptions.regionCodes.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="CampusName"
            value={filters.campusName ?? ""}
            onChange={(e) => updateField("campusName", e.target.value)}
          >
            <option value="">CampusName: All Campuses</option>
            {data.filterOptions.campuses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="RiskStatus"
            value={filters.riskStatus ?? ""}
            onChange={(e) => updateField("riskStatus", e.target.value)}
          >
            <option value="">RiskStatus: All Risk Levels</option>
            {data.filterOptions.riskStatuses.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </SearchSelect>
        </div>

        {/* Collapsible Secondary Filters (4 Controls: ClusterName, ProvinceName, CampusCityName, FeedbackName) */}
        {showMoreFilters && (
          <div className="more-filters-panel">
            <SearchSelect
              className="select"
              aria-label="ClusterName"
              value={filters.clusterName ?? ""}
              onChange={(e) => updateField("clusterName", e.target.value)}
            >
              <option value="">ClusterName: All Clusters</option>
              {data.filterOptions.clusters.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="ProvinceName"
              value={filters.provinceName ?? ""}
              onChange={(e) => updateField("provinceName", e.target.value)}
            >
              <option value="">ProvinceName: All Provinces</option>
              {data.filterOptions.provinces.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="CampusCityName"
              value={filters.campusCityName ?? ""}
              onChange={(e) => updateField("campusCityName", e.target.value)}
            >
              <option value="">CampusCityName: All Cities</option>
              {data.filterOptions.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="FeedbackName"
              value={filters.feedbackName ?? ""}
              onChange={(e) => updateField("feedbackName", e.target.value)}
            >
              <option value="">FeedbackName: All Feedback Types</option>
              {data.filterOptions.feedbackTypes.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </SearchSelect>
          </div>
        )}
      </div>

      {/* ---------- 2. TOP ROW: DAILY FEEDBACK TREND CHART + TOTAL FEEDBACK KPI SCORECARD ---------- */}
      {isEmpty ? (
        <div style={{ marginTop: 14 }}>
          <NoDataState message="No data available" />
        </div>
      ) : (
        <>
      <StorySection
        step={1}
        title="Daily Feedback Trend & Total Feedback Scorecard"
        question="When were parent feedback items logged across the selected period?"
        decision="Escalate daily concern spikes immediately to campus heads for 24-hour parent callback."
      >
        <div className="grid-2">
          <Card
            title={
              peakFeedbackDay && peakFeedbackDay.count > 0
                ? `Daily Concerns Peaked on ${peakFeedbackDay.label} (${fmt(peakFeedbackDay.count)} Cases)`
                : `Daily Feedback (${data.meta.dateRange.startDate} → ${data.meta.dateRange.endDate})`
            }
            sub={`Daily parent feedback items across ${data.dailyTrend.length} days`}
            decision="Contact parents within 24 hours on days with elevated concern submissions."
          >
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                <AreaChart
                  data={data.dailyTrend}
                  margin={{ top: 18, right: 16, left: -12, bottom: 4 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke={INK.grid}
                    strokeDasharray="3 6"
                  />
                  <XAxis
                    dataKey="label"
                    stroke={INK.muted}
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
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
                          <div className="tip-title">{label}, 2026</div>
                          <div className="tip-row">
                            <span>No. of Feedback</span>
                            <b className="num">{String(payload[0].value)}</b>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke={CHART[0]}
                    strokeWidth={3}
                    fill={CHART[0]}
                    fillOpacity={0.18}
                    dot={{ r: 3.5, fill: "#fff", stroke: CHART[0], strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card
            title="Total Feedback Scorecard"
            sub="Comparison vs. previous equal-length window"
            decision="Keep high- and medium-risk parent concerns on the weekly regional review agenda."
          >
            <div className="kpi featured" style={{ padding: "20px 20px" }}>
              <div className="kpi-top">
                <span className="kpi-label">Total Feedback</span>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: "auto" }}>
                  <span className={`pill ${data.kpi.deltaPct <= 0 ? "good" : "bad"} num`}>
                    {data.kpi.deltaPct <= 0 ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}{" "}
                    {data.kpi.deltaPct > 0 ? `+${data.kpi.deltaPct}%` : `${data.kpi.deltaPct}%`}
                  </span>
                  <InfoTooltip
                    title="Total Feedback"
                    whatItShows={resolveTooltipMeta("Total Feedback").whatItShows}
                    howCalculated={resolveTooltipMeta("Total Feedback").howCalculated}
                    variant="on-dark"
                  />
                </div>
              </div>
              <div className="kpi-value num" style={{ fontSize: 42 }}>
                {fmt(data.kpi.totalFeedback)}
              </div>
              <div className="kpi-hint" style={{ marginTop: 8 }}>
                {data.kpi.totalFeedback <= data.kpi.previousFeedback ? (
                  <>
                    Down from <b>{fmt(data.kpi.previousFeedback)}</b> concerns in
                    the previous period (<b>{Math.abs(data.kpi.deltaPct)}%</b>{" "}
                    reduction).
                  </>
                ) : (
                  <>
                    Up from <b>{fmt(data.kpi.previousFeedback)}</b> concerns in
                    the previous period (<b>+{data.kpi.deltaPct}%</b> increase).
                  </>
                )}
              </div>
              <KpiDeltaRow comparison={feedbackComp} />
            </div>
            <Insight>
              All <b>{data.kpi.totalFeedback}</b> logged concerns have been
              routed to the respective campus heads for resolution.
            </Insight>
          </Card>
        </div>
      </StorySection>

      {/* ---------- 3. MIDDLE FULL-WIDTH BAR CHART: FEEDBACK BY TYPE ---------- */}
      <StorySection
        step={2}
        title="Feedback by Type"
        question="Which concern categories account for this period's feedback?"
        decision="Assign category owners in academics, fees, and student wellbeing to address recurring themes."
      >
        <Card
          title={
            topFeedbackType
              ? `${topFeedbackType.name} Leads Parent Concerns (${fmt(topFeedbackType.count)} Cases · ${topFeedbackType.sharePct}%)`
              : "Feedback by Type"
          }
          sub="Distribution of parent feedback across concern categories"
          decision={
            topFeedbackType
              ? `Address root causes in ${topFeedbackType.name} (${fmt(topFeedbackType.count)} logged cases) with campus leadership.`
              : "Address root causes in top feedback categories."
          }
        >
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
              <BarChart
                data={data.byType}
                margin={{ top: 24, right: 20, left: -10, bottom: 4 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke={INK.grid}
                  strokeDasharray="3 6"
                />
                <XAxis
                  dataKey="name"
                  stroke={INK.soft}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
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
                        <div className="tip-row">
                          <span>No. of Feedback</span>
                          <b className="num">{String(payload[0].value)}</b>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 2, 2]} maxBarSize={64}>
                  {data.byType.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={CHART[idx % CHART.length]}
                    />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="top"
                    offset={8}
                    style={{ fill: INK.soft, fontSize: 12.5, fontWeight: 800 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </StorySection>

      {/* ---------- 4. BREAKDOWN SECTION (5 RANKED TABLES + 1 DONUT CHART) ---------- */}
      <StorySection
        step={3}
        title="Geographic & Risk Status Breakdown"
        question="How is feedback distributed by Province, City, Risk Status, Region, Cluster, and Campus?"
      >
        {/* Row 1: 2-Column Grid (Province Table, City Table) */}
        <div className="grid-2-even">
          <Card title="Feedback by Province" sub="Provincial distribution">
            <RankedCountTable label="Province" rows={data.byProvince} />
          </Card>

          <Card title="Feedback by City" sub="City-level distribution">
            <RankedCountTable label="City" rows={data.byCity} />
          </Card>
        </div>

        {/* Row 2: 2-Column Grid (Left stacked Region + Cluster tables, Right Risk Donut + Campus table) */}
        <div className="grid-2-even" style={{ marginTop: 14 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
            <Card title="Feedback by Region" sub="Regional distribution">
              <RankedCountTable label="Region" rows={data.byRegion} />
            </Card>
            <Card title="Feedback by Cluster" sub="Cluster distribution">
              <RankedCountTable label="Cluster" rows={data.byCluster} />
            </Card>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
            <Card
              title={
                topRiskStatus
                  ? `${topRiskStatus.name} Risk Represents ${topRiskStatus.sharePct}% of Cases (${fmt(topRiskStatus.count)})`
                  : "Feedback by Risk Status"
              }
              sub="Risk classification share (Low, Medium, High)"
              decision={
                highRiskCount + mediumRiskCount > 0
                  ? `Prioritize resolution of ${fmt(highRiskCount + mediumRiskCount)} High/Medium risk cases before they escalate to withdrawals.`
                  : "Maintain rapid response on low-risk parent inquiries."
              }
            >
              <Donut
                data={data.byRiskStatus.map((r) => ({
                  name: r.name,
                  value: r.count,
                }))}
                colors={[CHART[1], CHART[0], CHART[3]]}
                centerLabel="Feedback Items"
                unit="Concerns"
              />
            </Card>

            <Card
              title={
                topConcernCampus
                  ? `${topConcernCampus.name} Tops Campus Concerns (${fmt(topConcernCampus.count)} Cases)`
                  : "Feedback by Campus"
              }
              sub="Campus-level distribution"
              decision={
                topConcernCampus
                  ? `Review parent callback logs with ${topConcernCampus.name} campus head.`
                  : "Review parent callback logs with campus heads."
              }
            >
              <RankedCountTable label="Campus" rows={data.byCampus} searchable />
            </Card>
          </div>
        </div>
      </StorySection>

      {/* ---------- 5. FULL-WIDTH BOTTOM TABLE: ALL FEEDBACK SUMMARY ---------- */}
      <StorySection
        step={4}
        title="All Feedback Summary"
        question="Complete parent feedback remarks and risk classification"
      >
        <Card
          title="All Feedback Summary"
          sub={`Showing ${filteredFeedbackRows.length} of ${data.feedbackRows.length} feedback records`}
        >
          <TableSearch
            value={feedbackSearch}
            onChange={setFeedbackSearch}
            placeholder="Search remarks, feedback type, campus, city, or risk status..."
            totalCount={data.feedbackRows.length}
            filteredCount={filteredFeedbackRows.length}
          />
          {filteredFeedbackRows.length === 0 ? (
            <TableSearchEmpty
              query={feedbackSearch}
              onClear={() => setFeedbackSearch("")}
            />
          ) : (
            <div
              className={
                filteredFeedbackRows.length > 12
                  ? "table-wrap wide-table mobile-cards desktop-scroll"
                  : "table-wrap wide-table mobile-cards"
              }
            >
              <table className="table">
                <thead>
                  <tr>
                    <th>Remarks</th>
                    <th>Feedback Type</th>
                    <th>Cluster</th>
                    <th>Province</th>
                    <th>City</th>
                    <th>Campus</th>
                    <th>RiskStatus</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFeedbackRows.map((row) => (
                    <tr key={row.id}>
                      <td className="mobile-primary" data-label="Remarks" style={{ whiteSpace: "normal" }}>
                        <b>{row.remarks}</b>
                        <div style={{ fontSize: 12, color: "var(--ink-3)" }}>
                          Logged on {row.dateLabel}, 2026
                        </div>
                      </td>
                      <td data-label="Feedback Type">{row.feedbackType}</td>
                      <td data-label="Cluster">{row.cluster}</td>
                      <td data-label="Province">{row.province}</td>
                      <td data-label="City">{row.city}</td>
                      <td data-label="Campus">
                        <b>{row.campus}</b>
                      </td>
                      <td data-label="Risk Status">
                        <span
                          className={`pill ${row.riskStatus === "Medium" ? "warn" : "good"}`}
                        >
                          {row.riskStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </StorySection>
        </>
      )}

      <p className="footnote">
        <Sparkles size={12} style={{ verticalAlign: "-1px" }} /> NSE Business
        Intelligence · Updated till {data.meta.updatedTill} · Live Data •
        sample data
      </p>
    </>
  );
}

