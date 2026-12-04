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
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Building2,
  Clock,
  DoorOpen,
  Filter,
  Loader2,
  RotateCcw,
  Sparkles,
  Users,
} from "lucide-react";
import { Donut, MultiLineYAxisTick } from "@/components/charts/Charts";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import DatePresetBar from "@/components/ui/DatePresetBar";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import InfoTooltip from "@/components/ui/InfoTooltip";
import { KpiDeltaRow } from "@/components/ui/KpiCard";
import StorySection, { Card } from "@/components/ui/StorySection";
import TableSearch, { TableSearchEmpty } from "@/components/ui/TableSearch";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { authFetch } from "@/lib/auth-fetch";
import { blockPoints, computeSeriesForecast, type ForecastPoint } from "@/lib/forecast";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { resolveTooltipMeta } from "@/lib/tooltip-registry";
import { buildDateUrlEntries, replaceUrlParams } from "@/lib/url-filters";
import type {
  FootfallDashboardData,
  FootfallFilterParams,
  FootfallShareRow,
} from "@/lib/data/footfall/types";
import { fmt } from "@/lib/format";
import { CHART, INK } from "@/lib/theme";

function NoDataBox({ height = 220 }: { height?: number }) {
  return <NoDataState height={height} />;
}

function FootfallShareTable({
  label,
  rows,
  searchPlaceholder,
}: {
  label: string;
  rows: FootfallShareRow[];
  searchPlaceholder?: string;
}) {
  const [query, setQuery] = useState("");
  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        String(r.visitors).includes(q) ||
        `${r.sharePct.toFixed(1)}%`.includes(q),
    );
  }, [rows, query]);

  if (rows.length === 0) {
    return <NoDataBox height={180} />;
  }
  const maxVal = Math.max(1, ...rows.map((r) => r.visitors));
  const total = filteredRows.reduce((s, r) => s + r.visitors, 0);
  const totalPct = filteredRows.reduce((s, r) => s + r.sharePct, 0);
  const isShort = filteredRows.length <= 6;

  return (
    <>
      <TableSearch
        value={query}
        onChange={setQuery}
        placeholder={searchPlaceholder ?? `Search ${label.toLowerCase()}...`}
        totalCount={rows.length}
        filteredCount={filteredRows.length}
      />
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
                <th className="r">Visitors</th>
                <th className="r">% of Total</th>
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
                          width: `${(row.visitors / maxVal) * 100}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td className="r num">
                    <b>{fmt(row.visitors)}</b>
                  </td>
                  <td className="r num">{row.sharePct.toFixed(1)}%</td>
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
                <td className="r num">
                  <b>{query.trim() ? `${totalPct.toFixed(1)}%` : "100%"}</b>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}

export default function FootfallDashboard({
  initialData,
  initialFilters,
  defaultDateRange,
  fullDateRange,
  fallbackForecastSeries = [],
}: {
  initialData: FootfallDashboardData;
  initialFilters?: FootfallFilterParams;
  defaultDateRange?: { startDate: string; endDate: string };
  fullDateRange?: { startDate: string; endDate: string };
  fallbackForecastSeries?: ForecastPoint[];
}) {
  const effectiveDefaultRange = defaultDateRange ?? initialData.meta.dateRange;
  const effectiveFullRange = fullDateRange ?? initialData.meta.dateRange;

  const [filters, setFilters] = useState<FootfallFilterParams>(() => ({
    province: initialFilters?.province,
    city: initialFilters?.city,
    campus: initialFilters?.campus,
    visitType: initialFilters?.visitType,
    startDate: initialFilters?.startDate ?? effectiveDefaultRange.startDate,
    endDate: initialFilters?.endDate ?? effectiveDefaultRange.endDate,
  }));
  const [data, setData] = useState<FootfallDashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(
    initialData.meta.error ?? null,
  );
  const [dailySummaryQuery, setDailySummaryQuery] = useState("");
  const [visitorLogQuery, setVisitorLogQuery] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  function syncUrl(next: FootfallFilterParams) {
    const dateParams = buildDateUrlEntries({
      startDate: next.startDate,
      endDate: next.endDate,
      defaultRange: effectiveDefaultRange,
      fullRange: effectiveFullRange,
    });
    replaceUrlParams({
      province: next.province,
      city: next.city,
      campus: next.campus,
      visitType: next.visitType,
      ...dateParams,
    });
  }

  const reversedDailyTrend = useMemo(
    () => data.dailyTrend.slice().reverse(),
    [data.dailyTrend],
  );
  const filteredDailySummary = useMemo(() => {
    const q = dailySummaryQuery.trim().toLowerCase();
    if (!q) return reversedDailyTrend;
    return reversedDailyTrend.filter(
      (d) =>
        `${d.label}, 2026`.toLowerCase().includes(q) ||
        d.date.toLowerCase().includes(q) ||
        String(d.visitors).includes(q),
    );
  }, [reversedDailyTrend, dailySummaryQuery]);

  const filteredVisitorLog = useMemo(() => {
    const q = visitorLogQuery.trim().toLowerCase();
    if (!q) return data.dailyDetailRows;
    return data.dailyDetailRows.filter(
      (row) =>
        row.campus.toLowerCase().includes(q) ||
        row.date.toLowerCase().includes(q) ||
        row.visitType.toLowerCase().includes(q) ||
        row.city.toLowerCase().includes(q) ||
        row.province.toLowerCase().includes(q) ||
        String(row.visitors).includes(q),
    );
  }, [data.dailyDetailRows, visitorLogQuery]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function applyFilters(next: FootfallFilterParams) {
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
      if (next.province) qs.set("province", next.province);
      if (next.city) qs.set("city", next.city);
      if (next.campus) qs.set("campus", next.campus);
      if (next.visitType) qs.set("visitType", next.visitType);
      if (next.startDate) qs.set("startDate", next.startDate);
      if (next.endDate) qs.set("endDate", next.endDate);

      const res = await authFetch(`/api/dashboards/footfall?${qs.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = (await res.json()) as FootfallDashboardData;
      if (seq !== reqSeqRef.current) return;
      setData(updated);
      if (updated.meta.error) {
        setFetchError(updated.meta.error);
      }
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

  function updateField<K extends keyof FootfallFilterParams>(
    key: K,
    value: FootfallFilterParams[K],
  ) {
    applyFilters({ ...filters, [key]: value || undefined });
  }

  function resetAll() {
    applyFilters({
      startDate: effectiveDefaultRange.startDate,
      endDate: effectiveDefaultRange.endDate,
    });
    replaceUrlParams({});
  }

  const isEmpty = data.kpis.totalVisitors === 0;
  const peakWeekday = [...data.byWeekday].sort(
    (a, b) => b.visitors - a.visitors,
  )[0];
  const peakDay = [...data.dailyTrend].sort(
    (a, b) => b.visitors - a.visitors,
  )[0];
  const topProvince = data.byProvince[0];
  const topCity = data.top10Cities[0];
  const lowestCampus = data.byCampus[data.byCampus.length - 1];

  const pk = data.prevKpis;
  const halfIdx = Math.floor(data.dailyTrend.length / 2);
  const firstHalfDays = halfIdx > 0 ? data.dailyTrend.slice(0, halfIdx) : [];
  const secondHalfDays = halfIdx > 0 ? data.dailyTrend.slice(halfIdx) : [];
  const firstHalfSum = firstHalfDays.reduce((s, d) => s + d.visitors, 0);
  const secondHalfSum = secondHalfDays.reduce((s, d) => s + d.visitors, 0);
  const firstHalfAvg =
    firstHalfDays.length > 0 ? Math.round(firstHalfSum / firstHalfDays.length) : null;
  const secondHalfAvg =
    secondHalfDays.length > 0 ? Math.round(secondHalfSum / secondHalfDays.length) : null;

  const totalVisitorsComp = buildKpiComparison({
    current: pk ? (pk.currentVisitors ?? data.kpis.totalVisitors) : secondHalfSum,
    previous: pk ? pk.totalVisitors : (firstHalfDays.length > 0 ? firstHalfSum : null),
    polarity: "up",
    periodLabel: pk?.label ?? "Recent half vs prior half",
  });
  const avgVisitorsComp = buildKpiComparison({
    current: pk ? (pk.currentAvgPerDay ?? data.kpis.avgVisitorsPerDay) : secondHalfAvg,
    previous: pk ? pk.avgVisitorsPerDay : firstHalfAvg,
    polarity: "up",
    periodLabel: pk?.label ?? "Recent half vs prior half",
  });
  const topVisitTypeComp = buildKpiComparison({
    current: pk?.currentTopVisitTypeVisitors ?? data.kpis.topVisitType.visitors,
    previous: pk?.topVisitTypeVisitors ?? data.byVisitType[1]?.visitors ?? null,
    polarity: "up",
    periodLabel: pk
      ? pk.label
      : data.byVisitType[1]
        ? `vs #2 (${data.byVisitType[1].name})`
        : "vs prior period",
  });
  const topCampusComp = buildKpiComparison({
    current: pk?.currentTopCampusVisitors ?? data.kpis.topCampus.visitors,
    previous: pk?.topCampusVisitors ?? data.byCampus[1]?.visitors ?? null,
    polarity: "up",
    periodLabel: pk
      ? pk.label
      : data.byCampus[1]
        ? `vs #2 (${data.byCampus[1].name})`
        : "vs prior period",
  });

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          Student Dashboards /{" "}
          <b>NSE Footfall Dashboard — Daily Foot-fall Analysis</b>
        </div>
        <div className="topbar-right">
          <DataStatusBadge
            hasData={!isEmpty}
            projectId={data.meta.projectId}
          />
          <span className="badge">
            <Clock size={13} /> Data updated till {data.meta.dataUpdatedTill} ·{" "}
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
            Admissions & Front-Desk · Daily Visitor Analytics
          </div>
          <h1>NSE Footfall Dashboard — Daily Foot-fall Analysis</h1>
          <p className="hero-lead">
            {isEmpty ? (
              <>
                No data available for the selected criteria. Adjust or reset the
                active filters below to inspect daily campus footfall from
                sample data.
              </>
            ) : (
              <>
                Recording <b>{fmt(data.kpis.totalVisitors)}</b> campus visitors
                (averaging <b>{fmt(data.kpis.avgVisitorsPerDay)}</b> visitors
                per day), led by <b>{data.kpis.topVisitType.name}</b>.
              </>
            )}
          </p>
          <div className="hero-tags">
            <span className="hero-tag">
              <DoorOpen size={15} /> Total Visitors{" "}
              <b>{isEmpty ? "0" : fmt(data.kpis.totalVisitors)}</b>
            </span>
            <span className="hero-tag">
              <Users size={15} /> Avg / Day{" "}
              <b>{isEmpty ? "0" : fmt(data.kpis.avgVisitorsPerDay)}</b>
            </span>
            <span className="hero-tag">
              <Building2 size={15} /> Top Campus{" "}
              <b>{data.kpis.topCampus.name}</b>
            </span>
          </div>
        </div>

        <div className="hero-points">
          <div className="hero-point">
            <DoorOpen size={18} />
            <div>
              <b>Top Visit Category: {data.kpis.topVisitType.name}</b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {isEmpty
                  ? "No data available for the selected criteria."
                  : `${fmt(data.kpis.topVisitType.visitors)} walk-in & scheduled visitors recorded.`}
              </div>
            </div>
          </div>
          <div className="hero-point">
            <Building2 size={18} />
            <div>
              <b>Highest Footfall Campus: {data.kpis.topCampus.name}</b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {isEmpty
                  ? "No data available for the selected criteria."
                  : `${fmt(data.kpis.topCampus.visitors)} visitors logged during the selected window.`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 2-MINUTE EXECUTIVE BRIEF ---------- */}
      <ExecutiveBrief
        title="Footfall Executive Brief — 2-Minute Summary"
        subtitle={`Live visitor distribution across ${data.byCampus.length} reporting campuses (${data.meta.dateRange.startDate || "Start"} → ${data.meta.dateRange.endDate || "End"})`}
        items={
          isEmpty
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Rows",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Reset
                      province, city, campus, or date range filters to load live
                      visitor records.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: "green",
                  badge: `${fmt(data.kpis.topCampus.visitors)} Top Campus`,
                  text: (
                    <>
                      <b>Leading Footfall Hub:</b>{" "}
                      <b>{data.kpis.topCampus.name}</b> leads network visitor
                      traffic with <b>{fmt(data.kpis.topCampus.visitors)}</b>{" "}
                      visitors, while <b>{data.kpis.topVisitType.name}</b> is
                      the #1 visit purpose (
                      <b>{fmt(data.kpis.topVisitType.visitors)}</b> visits).
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: `${fmt(data.kpis.avgVisitorsPerDay)} Avg / Day`,
                  text: (
                    <>
                      <b>Network Standing:</b> Total of{" "}
                      <b>{fmt(data.kpis.totalVisitors)}</b> visitors across{" "}
                      <b>{fmt(data.byCampus.length)}</b> campuses and{" "}
                      <b>{fmt(data.byProvince.length)}</b> provinces
                      {peakWeekday
                        ? `, peaking on ${peakWeekday.weekday} (${fmt(peakWeekday.visitors)} visitors · ${peakWeekday.sharePct}%)`
                        : ""}
                      .
                    </>
                  ),
                },
                {
                  tone: "amber",
                  badge: "Front-Desk Watchlist",
                  text: (
                    <>
                      <b>Low-Traffic & Logging Audit:</b>{" "}
                      {lowestCampus ? (
                        <>
                          <b>{lowestCampus.name}</b> logged only{" "}
                          <b>{fmt(lowestCampus.visitors)}</b> visitors (
                          <b>{lowestCampus.sharePct}%</b> share) — verify daily
                          front-desk register compliance.
                        </>
                      ) : (
                        <>Monitor daily front-desk visitor logging compliance.</>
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
          // 6-active-day blocks (about a school week): single days swing too much (one quiet day
          // made the line predict 0 visitors).
          points:
            data.dailyTrend.length >= 12
              ? blockPoints(data.dailyTrend.map((d) => ({ label: d.label, value: d.visitors })), 6)
              : fallbackForecastSeries,
          metricName: "Campus footfall per week (6 active days)",
          unitType: "count",
          higherIsBetter: true,
          nextPeriodLabel: "Next 6 active days",
        })}
      />

      {/* ---------- NEXT STEPS ---------- */}
      <NextStepsBrief
        title="Footfall Next Steps"
        subtitle="Priority front-desk conversion, low-traffic campus audits & peak-day staffing"
        items={(() => {
          if (isEmpty) return [];
          const items: NextStepItem[] = [];
          if (lowestCampus) {
            items.push({
              priority: "High",
              action: `Audit low visitor volume & register logging at ${lowestCampus.name}`,
              detail: `Lowest footfall campus in the selected window with ${fmt(lowestCampus.visitors)} visitors (${lowestCampus.sharePct}% share vs ${fmt(data.kpis.topCampus.visitors)} at ${data.kpis.topCampus.name}).`,
              metricTag: `${fmt(lowestCampus.visitors)} visits`,
            });
          }
          if (data.kpis.topVisitType.visitors > 0) {
            items.push({
              priority: "Medium",
              action: `Optimize admission conversion for ${data.kpis.topVisitType.name} visitors`,
              detail: `Top visit purpose accounting for ${fmt(data.kpis.topVisitType.visitors)} of ${fmt(data.kpis.totalVisitors)} total visitors across ${fmt(data.byCampus.length)} campuses.`,
              metricTag: `${fmt(data.kpis.topVisitType.visitors)} visits`,
            });
          }
          if (peakWeekday) {
            items.push({
              priority: "Watch",
              action: `Align reception & counselor coverage for ${peakWeekday.weekday} peaks`,
              detail: `Busiest weekday with ${fmt(peakWeekday.visitors)} visitors (${peakWeekday.sharePct}% of traffic; daily average ${fmt(data.kpis.avgVisitorsPerDay)}).`,
              metricTag: `${peakWeekday.sharePct}% share`,
            });
          }
          return items;
        })()}
        methodologyTip="Flags the lowest-volume campus for logging/marketing review, highest-volume visit purpose for conversion focus, and peak weekday staffing demand."
      />

      {/* ---------- 1. 5 TOP CONTROLS (1 ROW) ---------- */}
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
            aria-label="Updating footfall filters"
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
            <Filter size={16} /> 5 Footfall Controls (Province, City, Campus,
            Visit Type, Date Range Picker)
          </span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <DatePresetBar
              startDate={filters.startDate}
              endDate={filters.endDate}
              anchorDate={effectiveFullRange.endDate || data.meta.dataUpdatedTill}
              defaultRange={effectiveFullRange}
              onSelectRange={({ startDate, endDate }) =>
                applyFilters({ ...filters, startDate, endDate })
              }
            />
            {loading && (
              <span className="filter-sync-pill" role="status" aria-live="polite">
                <Loader2 size={13} className="nx-spin" /> Updating…
              </span>
            )}
            <button type="button" className="btn-ghost" onClick={resetAll}>
              <RotateCcw size={14} /> Reset filters
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
            gap: 10,
          }}
        >
          <SearchSelect
            className="select"
            aria-label="Province"
            value={filters.province ?? ""}
            onChange={(e) => updateField("province", e.target.value)}
          >
            <option value="">Province: All Provinces</option>
            {data.filterOptions.provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="City"
            value={filters.city ?? ""}
            onChange={(e) => updateField("city", e.target.value)}
          >
            <option value="">City: All Cities</option>
            {data.filterOptions.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="Campus"
            value={filters.campus ?? ""}
            onChange={(e) => updateField("campus", e.target.value)}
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
            aria-label="Visit Type"
            value={filters.visitType ?? ""}
            onChange={(e) => updateField("visitType", e.target.value)}
          >
            <option value="">Visit Type: All Visit Types</option>
            {data.filterOptions.visitTypes.map((vt) => (
              <option key={vt} value={vt}>
                {vt}
              </option>
            ))}
          </SearchSelect>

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
        </div>
        {data.meta.missingVisitorCountRows > 0 && (
          <div
            style={{
              marginTop: 8,
              fontSize: 12,
              color: "var(--muted)",
            }}
          >
            Note: <b>{fmt(data.meta.missingVisitorCountRows)}</b> footfall{" "}
            {data.meta.missingVisitorCountRows === 1 ? "row has" : "rows have"}{" "}
            no recorded visitor count and{" "}
            {data.meta.missingVisitorCountRows === 1 ? "is" : "are"} counted as{" "}
            0.
          </div>
        )}
      </div>

      {/* ---------- 2. UPPER SECTION: MAIN CHART + 2x2 KPI SCORECARDS ---------- */}
      <StorySection
        step={1}
        title="No. of Visitors by Days & Footfall Scorecards"
        question="How does daily visitor footfall fluctuate and which visit type & campus lead?"
        decision="Staff front-desk reception and counselors around peak visitor days and top visit purposes."
      >
        <div className="grid-2">
          <Card
            title={
              isEmpty || !peakDay
                ? "Daily Visitor Traffic Trend"
                : `Daily Footfall Peaked on ${peakDay.label} (${fmt(peakDay.visitors)} Visitors)`
            }
            sub={`Daily visitor volume across ${data.dailyTrend.length} active days (${fmt(data.kpis.avgVisitorsPerDay)} avg/day)`}
            decision="Align front-desk staffing and admissions counselor availability with peak daily traffic."
          >
            {isEmpty ? (
              <NoDataBox height={280} />
            ) : (
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <AreaChart
                    data={data.dailyTrend}
                    margin={{ top: 18, right: 16, left: -6, bottom: 4 }}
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
                              <span>Visitors</span>
                              <b className="num">
                                {Number(payload[0].value ?? 0).toLocaleString(
                                  "en-US",
                                )}
                              </b>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      stroke={CHART[0]}
                      strokeWidth={3}
                      fill={CHART[0]}
                      fillOpacity={0.18}
                      dot={{
                        r: 3.5,
                        fill: "#fff",
                        stroke: CHART[0],
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 14,
              alignContent: "stretch",
            }}
          >
            <div className="kpi featured">
              <div className="kpi-top">
                <span className="kpi-label">Total No. of Visitors</span>
                <InfoTooltip
                  title="Total No. of Visitors"
                  whatItShows={resolveTooltipMeta("Total No. of Visitors").whatItShows}
                  howCalculated={resolveTooltipMeta("Total No. of Visitors").howCalculated}
                  variant="on-dark"
                />
              </div>
              <div className="kpi-value num">
                {isEmpty ? "No data" : fmt(data.kpis.totalVisitors)}
              </div>
              <div className="kpi-hint">Cumulative visitors in range</div>
              {!isEmpty && <KpiDeltaRow comparison={totalVisitorsComp} />}
            </div>

            <div className="kpi gold">
              <div className="kpi-top">
                <span className="kpi-label">Avg Visitors per Day</span>
                <InfoTooltip
                  title="Avg Visitors per Day"
                  whatItShows={resolveTooltipMeta("Avg Visitors per Day").whatItShows}
                  howCalculated={resolveTooltipMeta("Avg Visitors per Day").howCalculated}
                  variant="on-dark"
                />
              </div>
              <div className="kpi-value num">
                {isEmpty ? "No data" : fmt(data.kpis.avgVisitorsPerDay)}
              </div>
              <div className="kpi-hint">Daily average footfall</div>
              {!isEmpty && <KpiDeltaRow comparison={avgVisitorsComp} />}
            </div>

            <div className="kpi">
              <div className="kpi-top">
                <span className="kpi-label">Visit Type with Most Visitors</span>
                <InfoTooltip
                  title="Visit Type with Most Visitors"
                  whatItShows={resolveTooltipMeta("Visit Type with Most Visitors").whatItShows}
                  howCalculated={resolveTooltipMeta("Visit Type with Most Visitors").howCalculated}
                />
              </div>
              <div
                className="kpi-value"
                style={{ fontSize: 18, lineHeight: 1.25, marginTop: 6 }}
              >
                {isEmpty ? "No data" : data.kpis.topVisitType.name}
              </div>
              <div className="kpi-hint num">
                {isEmpty
                  ? "—"
                  : `${fmt(data.kpis.topVisitType.visitors)} visitors`}
              </div>
              {!isEmpty && <KpiDeltaRow comparison={topVisitTypeComp} />}
            </div>

            <div className="kpi">
              <div className="kpi-top">
                <span className="kpi-label">Campus with Most Visitors</span>
                <InfoTooltip
                  title="Campus with Most Visitors"
                  whatItShows={resolveTooltipMeta("Campus with Most Visitors").whatItShows}
                  howCalculated={resolveTooltipMeta("Campus with Most Visitors").howCalculated}
                />
              </div>
              <div
                className="kpi-value"
                style={{ fontSize: 16.5, lineHeight: 1.25, marginTop: 6 }}
              >
                {isEmpty ? "No data" : data.kpis.topCampus.name}
              </div>
              <div className="kpi-hint num">
                {isEmpty
                  ? "—"
                  : `${fmt(data.kpis.topCampus.visitors)} visitors`}
              </div>
              {!isEmpty && <KpiDeltaRow comparison={topCampusComp} />}
            </div>
          </div>
        </div>
      </StorySection>

      {/* ---------- 3. MIDDLE ROW: 3-COLUMN CHARTS GRID ---------- */}
      <StorySection
        step={2}
        title="Weekday, Provincial & Top City Footfall Distribution"
        question="Which days of the week, provinces, and cities drive the highest campus traffic?"
        decision="Schedule campus tour guides and admissions outreach on peak weekdays in top-traffic cities."
      >
        <div className="grid-3">
          {/* Col 1: % of Visitors by Week Day */}
          <Card
            title={
              isEmpty || !peakWeekday
                ? "% of Visitors by Week Day"
                : `${peakWeekday.weekday} Drives Peak Footfall (${peakWeekday.sharePct}% of Visits)`
            }
            sub="Horizontal percentage share (Mon – Sun)"
            decision={
              peakWeekday
                ? `Prioritize counselor coverage on ${peakWeekday.weekday}s when walk-in demand is highest.`
                : "Prioritize counselor coverage on peak walk-in days."
            }
          >
            {isEmpty ? (
              <NoDataBox height={220} />
            ) : (
              <div
                style={{
                  width: "100%",
                  minWidth: 0,
                  height: Math.max(195, data.byWeekday.length * 32 + 24),
                }}
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={160}>
                  <BarChart
                    data={data.byWeekday}
                    layout="vertical"
                    margin={{ top: 6, right: 42, left: 0, bottom: 4 }}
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
                      tickFormatter={(v) => `${v}%`}
                    />
                    <YAxis
                      type="category"
                      dataKey="weekday"
                      stroke={INK.soft}
                      fontSize={12}
                      width={46}
                      interval={0}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload;
                        return (
                          <div className="tip">
                            <div className="tip-title">{label}</div>
                            <div className="tip-row">
                              <span>Share</span>
                              <b className="num">{row.sharePct}%</b>
                            </div>
                            <div className="tip-row">
                              <span>Visitors</span>
                              <b className="num">{fmt(row.visitors)}</b>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="sharePct"
                      fill={CHART[0]}
                      radius={[0, 6, 6, 0]}
                      barSize={15}
                    >
                      <LabelList
                        dataKey="sharePct"
                        position="right"
                        formatter={(v: unknown) => `${Number(v ?? 0)}%`}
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
            )}
          </Card>

          {/* Col 2: Distribution of Visitors by Province */}
          <Card
            title={
              isEmpty || !topProvince
                ? "Distribution of Visitors by Province"
                : `${topProvince.name} Leads Provincial Footfall (${topProvince.sharePct.toFixed(1)}%)`
            }
            sub="Provincial share of campus visitors"
            decision={
              topProvince
                ? `Audit visitor register compliance in lower-share provinces outside ${topProvince.name}.`
                : "Audit visitor register compliance across provinces."
            }
          >
            {isEmpty ? (
              <NoDataBox height={220} />
            ) : (
              <Donut
                data={data.byProvince.map((p) => ({
                  name: p.name,
                  value: p.visitors,
                }))}
                colors={[CHART[0], CHART[1], CHART[2], CHART[4]]}
                centerLabel="Visitors"
                unit="Visitors"
              />
            )}
          </Card>

          {/* Col 3: Top 10 Cities by Visitors */}
          <Card
            title={
              isEmpty || !topCity
                ? "Top 10 Cities by Visitors"
                : `${topCity.name} Tops City Footfall (${fmt(topCity.visitors)} Visitors)`
            }
            sub="Horizontal bar ranking of top 10 cities"
            decision={
              topCity
                ? `Focus local admissions conversion follow-ups on high-footfall hubs led by ${topCity.name}.`
                : "Focus local admissions conversion follow-ups on high-footfall cities."
            }
          >
            {isEmpty ? (
              <NoDataBox height={220} />
            ) : (
              <div
                style={{
                  width: "100%",
                  minWidth: 0,
                  height: Math.max(185, data.top10Cities.length * 30 + 26),
                }}
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={160}>
                  <BarChart
                    data={data.top10Cities}
                    layout="vertical"
                    margin={{ top: 6, right: 40, left: 4, bottom: 4 }}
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
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke={INK.soft}
                      width={112}
                      interval={0}
                      tickLine={false}
                      axisLine={false}
                      tick={
                        <MultiLineYAxisTick
                          maxCharsPerLine={15}
                          maxLines={2}
                          fontSize={12}
                        />
                      }
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="tip">
                            <div className="tip-title">{label}</div>
                            <div className="tip-row">
                              <span>Visitors</span>
                              <b className="num">
                                {Number(payload[0].value ?? 0).toLocaleString(
                                  "en-US",
                                )}
                              </b>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="visitors"
                      fill={CHART[1]}
                      radius={[0, 6, 6, 0]}
                      barSize={14}
                    >
                      <LabelList
                        dataKey="visitors"
                        position="right"
                        formatter={(v: unknown) => fmt(Number(v ?? 0))}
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
            )}
          </Card>
        </div>
      </StorySection>

      {/* ---------- 4. LOWER TABLES SECTION ---------- */}
      <StorySection
        step={3}
        title="Visit Type, Campus & Daily Visitor Breakdown Tables"
        question="Detailed tabular breakdown by Visit Type, Campus, and Daily logs"
      >
        <div className="grid-2-even">
          <Card title="Visitors by Visit Type" sub="Visit Type, Visitors, % of Total">
            <FootfallShareTable label="Visit Type" rows={data.byVisitType} />
          </Card>

          <div className="op-col-match-wrap">
            <Card className="op-col-tall" title="Visitors by Campus" sub="Campus, Visitors, % of Total">
              <FootfallShareTable label="Campus" rows={data.byCampus} />
            </Card>
          </div>
        </div>

        <div className="grid-2-even" style={{ marginTop: 16 }}>
          <Card
            title="Daily Footfall Summary"
            sub="Date-wise aggregated visitor counts"
          >
            {isEmpty ? (
              <NoDataBox height={200} />
            ) : (
              <>
                <TableSearch
                  value={dailySummaryQuery}
                  onChange={setDailySummaryQuery}
                  placeholder="Search date or visitor count..."
                  totalCount={reversedDailyTrend.length}
                  filteredCount={filteredDailySummary.length}
                />
                {filteredDailySummary.length === 0 ? (
                  <TableSearchEmpty
                    query={dailySummaryQuery}
                    onClear={() => setDailySummaryQuery("")}
                  />
                ) : (
                  <div
                    className={
                      filteredDailySummary.length > 12
                        ? "table-wrap desktop-scroll"
                        : "table-wrap"
                    }
                  >
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th className="r">Total Visitors</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDailySummary.map((d) => (
                          <tr key={d.date}>
                            <td>
                              <b>{d.label}, 2026</b>
                            </td>
                            <td className="r num">
                              <b>{fmt(d.visitors)}</b>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </Card>

          <Card
            title="Campus Daily Visitor Log"
            sub="Recent campus-level visitor entries by visit type"
          >
            {isEmpty ? (
              <NoDataBox height={200} />
            ) : (
              <>
                <TableSearch
                  value={visitorLogQuery}
                  onChange={setVisitorLogQuery}
                  placeholder="Search campus, date, or visit type..."
                  totalCount={data.dailyDetailRows.length}
                  filteredCount={filteredVisitorLog.length}
                />
                {filteredVisitorLog.length === 0 ? (
                  <TableSearchEmpty
                    query={visitorLogQuery}
                    onClear={() => setVisitorLogQuery("")}
                  />
                ) : (
                  <div
                    className={
                      filteredVisitorLog.length > 12
                        ? "table-wrap mobile-cards desktop-scroll"
                        : "table-wrap mobile-cards"
                    }
                  >
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Campus</th>
                          <th>Visit Type</th>
                          <th className="r">Visitors</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(visitorLogQuery.trim()
                          ? filteredVisitorLog
                          : filteredVisitorLog.slice(0, 20)
                        ).map((row, idx) => (
                          <tr key={`${row.date}-${row.campus}-${idx}`}>
                            <td className="mobile-primary" data-label="Campus">
                              <b>{row.campus}</b>
                            </td>
                            <td data-label="Date">{row.date}</td>
                            <td data-label="Visit Type">{row.visitType}</td>
                            <td className="r num" data-label="Visitors">
                              <b>{fmt(row.visitors)}</b>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      </StorySection>

      <p className="footnote">
        <Sparkles size={12} style={{ verticalAlign: "-1px" }} /> NSE Business
        Intelligence · {data.meta.refreshRule.toLowerCase()} · Live Data •
        sample data
      </p>
    </>
  );
}

