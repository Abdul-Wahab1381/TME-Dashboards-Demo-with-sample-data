"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { DataNotes } from "@/components/ui/DataNotice";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  GraduationCap,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Donut } from "@/components/charts/Charts";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import DatePresetBar from "@/components/ui/DatePresetBar";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import KpiCard from "@/components/ui/KpiCard";
import StorySection, { Card } from "@/components/ui/StorySection";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { authFetch } from "@/lib/auth-fetch";
import { computeSeriesForecast, yearlyPoints, type ForecastPoint } from "@/lib/forecast";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { buildDateUrlEntries, replaceUrlParams } from "@/lib/url-filters";
import type {
  PassedStudentsDashboardData,
  PassedStudentsFilterParams,
  RankedShareRow,
} from "@/lib/data/passed-students/types";
import { fmt } from "@/lib/format";
import { CHART, INK } from "@/lib/theme";

function RankedShareTable({
  dimensionLabel,
  rows,
  grandTotalCount,
}: {
  dimensionLabel: string;
  rows: RankedShareRow[];
  grandTotalCount: number;
}) {
  if (!rows || rows.length === 0) {
    return <div className="empty">No Data</div>;
  }
  const maxVal = Math.max(1, ...rows.map((r) => r.count));
  const isShort = rows.length <= 6;

  return (
    <div
      className={[
        "table-wrap",
        rows.length > 12 ? "desktop-scroll" : "",
        isShort ? "short-table-wrap" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <table className={isShort ? "table short-paired-table" : "table"}>
        <thead>
          <tr>
            <th>{dimensionLabel}</th>
            <th className="r">Passed Students</th>
            <th className="r">% of Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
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
              <td className="r num">{row.sharePct.toFixed(2)}%</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr style={{ background: "var(--gold-100)", fontWeight: 800 }}>
            <td>
              <b>Grand total</b>
            </td>
            <td className="r num">
              <b>{fmt(grandTotalCount)}</b>
            </td>
            <td className="r num">
              <b>100%</b>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default function PassedStudentsDashboard({
  initialData,
  initialFilters,
  defaultDateRange,
  fullDateRange,
  fallbackForecastSeries = [],
}: {
  initialData: PassedStudentsDashboardData;
  initialFilters?: PassedStudentsFilterParams;
  defaultDateRange?: { startDate: string; endDate: string };
  fullDateRange?: { startDate: string; endDate: string };
  fallbackForecastSeries?: ForecastPoint[];
}) {
  const effectiveDefaultRange = defaultDateRange ?? initialData.meta.dateRange;
  const effectiveFullRange = fullDateRange ?? initialData.meta.dateRange;

  const [filters, setFilters] = useState<PassedStudentsFilterParams>(() => ({
    brand: initialFilters?.brand,
    tierName: initialFilters?.tierName,
    region: initialFilters?.region,
    cluster: initialFilters?.cluster,
    province: initialFilters?.province,
    cityName: initialFilters?.cityName,
    campusName: initialFilters?.campusName,
    className: initialFilters?.className,
    studentName: initialFilters?.studentName,
    startDate: initialFilters?.startDate ?? effectiveDefaultRange.startDate,
    endDate: initialFilters?.endDate ?? effectiveDefaultRange.endDate,
  }));
  const [data, setData] = useState<PassedStudentsDashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(
    initialData.meta.error ?? null,
  );
  const [tableSearch, setTableSearch] = useState("");
  const [showMoreFilters, setShowMoreFilters] = useState(() =>
    Boolean(
      initialFilters?.tierName ||
      initialFilters?.cluster ||
      initialFilters?.province ||
      initialFilters?.cityName ||
      initialFilters?.className ||
      initialFilters?.studentName,
    ),
  );
  const [page, setPage] = useState(0);
  const pageSize = 8;
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  function syncUrl(next: PassedStudentsFilterParams) {
    const dateParams = buildDateUrlEntries({
      startDate: next.startDate,
      endDate: next.endDate,
      defaultRange: effectiveDefaultRange,
      fullRange: effectiveFullRange,
    });
    replaceUrlParams({
      brand: next.brand,
      region: next.region,
      campusName: next.campusName,
      tierName: next.tierName,
      cluster: next.cluster,
      province: next.province,
      cityName: next.cityName,
      className: next.className,
      studentName: next.studentName,
      ...dateParams,
    });
  }

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function applyFilters(next: PassedStudentsFilterParams) {
    setFilters(next);
    setPage(0);
    syncUrl(next);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setLoading(true);
    setFetchError(null);
    try {
      const qs = new URLSearchParams();
      if (next.brand) qs.set("brand", next.brand);
      if (next.tierName) qs.set("tierName", next.tierName);
      if (next.region) qs.set("region", next.region);
      if (next.cluster) qs.set("cluster", next.cluster);
      if (next.startDate) qs.set("startDate", next.startDate);
      if (next.endDate) qs.set("endDate", next.endDate);
      if (next.cityName) qs.set("cityName", next.cityName);
      if (next.province) qs.set("province", next.province);
      if (next.campusName) qs.set("campusName", next.campusName);
      if (next.className) qs.set("className", next.className);
      if (next.studentName) qs.set("studentName", next.studentName);

      const res = await authFetch(
        `/api/dashboards/passed-students?${qs.toString()}`,
        { cache: "no-store", signal: controller.signal },
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = (await res.json()) as PassedStudentsDashboardData;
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

  function updateField<K extends keyof PassedStudentsFilterParams>(
    key: K,
    value: PassedStudentsFilterParams[K],
  ) {
    applyFilters({ ...filters, [key]: value || undefined });
  }

  function resetAll() {
    applyFilters({
      startDate: effectiveDefaultRange.startDate,
      endDate: effectiveDefaultRange.endDate,
    });
    setTableSearch("");
    replaceUrlParams({});
  }

  const searchedRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return data.rawStudentRows;
    return data.rawStudentRows.filter(
      (r) =>
        r.studentName.toLowerCase().includes(q) ||
        r.brand.toLowerCase().includes(q) ||
        r.campusName.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q) ||
        r.cluster.toLowerCase().includes(q),
    );
  }, [data.rawStudentRows, tableSearch]);

  const totalPages = Math.max(1, Math.ceil(searchedRows.length / pageSize));
  const pagedRows = searchedRows.slice(
    page * pageSize,
    page * pageSize + pageSize,
  );

  const isEmpty = data.kpis.totalPassedStudents === 0;
  const topBrand = data.byBrand[0];
  const topRegion = data.byRegion[0];
  const topCluster = data.byCluster[0];
  const topCampus = data.byCampus[0];
  const topCity = data.byCity[0];
  const topClass = data.byClassName[0];
  const topTier = data.byTierName[0];
  const topProvince = data.byProvince[0];
  const peakGradMonth = [...data.monthlyTrend].sort(
    (a, b) => b.passedCount - a.passedCount,
  )[0];
  const lowestBrand = data.byBrand[data.byBrand.length - 1];

  const pk = data.prevKpis;
  const lastMo = data.monthlyTrend[data.monthlyTrend.length - 1] ?? null;
  const prevMo = data.monthlyTrend[data.monthlyTrend.length - 2] ?? null;
  const passedComp = buildKpiComparison({
    current: pk
      ? (pk.currentPassed ?? data.kpis.totalPassedStudents)
      : (lastMo?.passedCount ?? null),
    previous: pk ? pk.totalPassedStudents : (prevMo?.passedCount ?? null),
    polarity: "up",
    periodLabel:
      pk?.label ??
      (lastMo && prevMo ? `${lastMo.month} vs ${prevMo.month}` : "vs prior period"),
  });
  const tenureComp = buildKpiComparison({
    current: pk?.currentAvgYears ?? data.kpis.avgYearsToPassOut,
    previous: pk?.avgYearsToPassOut ?? null,
    polarity: "neutral",
    periodLabel: pk?.label ?? "vs prior period",
  });

  const secondaryActiveCount = [
    filters.tierName,
    filters.cluster,
    filters.province,
    filters.cityName,
    filters.className,
    filters.studentName,
  ].filter(Boolean).length;

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          Student Dashboards / <b>Passed Students Dashboard Analysis</b>
        </div>
        <div className="topbar-right">
          <DataStatusBadge
            hasData={!isEmpty}
            projectId={data.meta.projectId}
          />
          <span className="badge">
            <Clock size={13} /> Data Updated till {data.meta.dataUpdatedTill} ·{" "}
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
            Academic Progression · Graduations & Pass-Outs
          </div>
          <h1>Passed Students Dashboard Analysis</h1>
          <p className="hero-lead">
            {isEmpty ? (
              <>
                No data available for the selected criteria. Reset or adjust
                filters below to inspect sample data passed-out student
                records.
              </>
            ) : (
              <>
                <b>{fmt(data.kpis.totalPassedStudents)}</b> students
                successfully passed out across NSE campuses with an average
                tenure of <b>{data.kpis.avgYearsToPassOut} years</b> to
                graduation.
              </>
            )}
          </p>
          <div className="hero-tags">
            <span className="hero-tag">
              <Award size={15} /> Total Passed{" "}
              <b>{fmt(data.kpis.totalPassedStudents)}</b>
            </span>
            <span className="hero-tag">
              <GraduationCap size={15} /> Avg Years to Pass Out{" "}
              <b>{data.kpis.avgYearsToPassOut} yrs</b>
            </span>
          </div>
        </div>

        <div className="hero-points">
          <div className="hero-point">
            <Award size={18} />
            <div>
              <b>
                Top Brand Share:{" "}
                {topBrand
                  ? `${topBrand.name} (${fmt(topBrand.count)} · ${topBrand.sharePct}%)`
                  : "—"}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {topCampus
                  ? `Top graduating campus: ${topCampus.name} (${fmt(topCampus.count)} students).`
                  : "No data available for the selected criteria."}
              </div>
            </div>
          </div>
          <div className="hero-point">
            <GraduationCap size={18} />
            <div>
              <b>
                Leading Qualifying Class:{" "}
                {topClass
                  ? `${topClass.name} (${fmt(topClass.count)} students)`
                  : "—"}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {topClass
                  ? `Represents ${topClass.sharePct}% of total passed-out students in selection.`
                  : "No data available for the selected criteria."}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 2-MINUTE EXECUTIVE BRIEF ---------- */}
      <ExecutiveBrief
        title="Graduations & Pass-Out Executive Brief — 2-Minute Summary"
        subtitle={`Live graduation cohort distribution & tenure synthesis (${data.meta.dateRange.startDate || "Start"} → ${data.meta.dateRange.endDate || "End"})`}
        items={
          isEmpty
            ? [
              {
                tone: "amber",
                badge: "0 Matching Graduates",
                text: (
                  <>
                    <b>No data available for the selected criteria:</b> Clear
                    active brand, tier, region, or date filters to view live
                    graduation records.
                  </>
                ),
              },
            ]
            : [
              {
                tone: "green",
                badge: topBrand
                  ? `${topBrand.sharePct}% Top Brand`
                  : "Top Cohort",
                text: (
                  <>
                    <b>Graduation Leaders:</b>{" "}
                    <b>{topBrand?.name ?? "N/A"}</b> leads network graduations
                    with <b>{fmt(topBrand?.count ?? 0)}</b> passed students,
                    while <b>{topCampus?.name ?? "N/A"}</b> is the #1
                    graduating campus (
                    <b>{fmt(topCampus?.count ?? 0)}</b> students).
                  </>
                ),
              },
              {
                tone: "blue",
                badge: `${data.kpis.avgYearsToPassOut} Yrs Avg Tenure`,
                text: (
                  <>
                    <b>Cohort Standing:</b>{" "}
                    <b>{fmt(data.kpis.totalPassedStudents)}</b> total passed
                    students across <b>{fmt(data.byCampus.length)}</b> top
                    campuses and <b>{fmt(data.byProvince.length)}</b>{" "}
                    provinces, averaging{" "}
                    <b>{data.kpis.avgYearsToPassOut} years</b> from admission
                    to graduation.
                  </>
                ),
              },
              {
                tone: "amber",
                badge: "Progression Watchlist",
                text: (
                  <>
                    <b>Small-Cohort Brand Review:</b>{" "}
                    {lowestBrand ? (
                      <>
                        <b>{lowestBrand.name}</b> accounts for{" "}
                        <b>{fmt(lowestBrand.count)}</b> passed students (
                        <b>{lowestBrand.sharePct}%</b> share) — verify
                        pass-out tagging across smaller campuses.
                      </>
                    ) : (
                      <>Review pass-out record completion across all tiers.</>
                    )}
                  </>
                ),
              },
            ]
        }
      />

      {/* ---------- FORECAST ---------- */}
      <ForecastCard
        forecast={(() => {
          // Students pass out once a year (end of session), so month-to-month lines are meaningless:
          // forecast the yearly total from completed years instead.
          const yearlyAll = yearlyPoints((data.monthlyTrend.length >= 2 ? data.monthlyTrend : []).map((m) => ({ label: m.month, value: m.passedCount })));
          // 2019-2022 hold a handful of records each (2, 10, 2, 14) against 1,400+ later: leave such years out,
          // they would read as explosive growth (+208%).
          const peak = Math.max(0, ...yearlyAll.map((p) => p.value));
          const yearly = yearlyAll.filter((p) => p.value >= peak * 0.1);
          return computeSeriesForecast({
            points: yearly,
            metricName: "Passed students per year",
            unitType: "count",
            higherIsBetter: true,
            nextPeriodLabel: `${new Date().getFullYear()} (full year)`,
            unavailableReason:
              yearly.length < 4
                ? "No forecast yet: pass-outs happen once a year, and it takes at least four fully recorded years (recording starts in 2023). Choose All dates to see the years."
                : undefined,
          });
        })()}
      />

      {/* ---------- NEXT STEPS ---------- */}
      <NextStepsBrief
        title="Passed Students Next Steps"
        subtitle="Priority graduation tagging, low-volume cohort reviews & alumni progression actions"
        items={(() => {
          if (isEmpty) return [];
          const items: NextStepItem[] = [];
          if (lowestBrand) {
            items.push({
              priority: "High",
              action: `Verify pass-out completion & progression for ${lowestBrand.name}`,
              detail: `Lowest graduation volume among active brands (${fmt(lowestBrand.count)} passed students · ${lowestBrand.sharePct}% share) — audit missing pass-out tags.`,
              metricTag: `${lowestBrand.sharePct}% share`,
            });
          }
          if (topCampus) {
            items.push({
              priority: "Medium",
              action: `Launch alumni & higher-tier placement counseling at ${topCampus.name}`,
              detail: `Largest graduating campus with ${fmt(topCampus.count)} passed students (${topCampus.sharePct}% of selected cohort).`,
              metricTag: `${fmt(topCampus.count)} grads`,
            });
          }
          items.push({
            priority: "Watch",
            action: `Track student progression tenure (${data.kpis.avgYearsToPassOut} yrs avg)`,
            detail: `${fmt(data.kpis.totalPassedStudents)} total graduates across ${fmt(data.byCampus.length)} campuses — align A-Level/college placement ahead of peak pass-out months.`,
            metricTag: `${data.kpis.avgYearsToPassOut} yrs avg`,
          });
          return items;
        })()}
        methodologyTip="Flags the smallest graduating brand cohort for pass-out tagging review, top graduating campus for placement counseling, and average graduation tenure."
      />

      {/* ---------- 1. 10 INTERACTIVE FILTERS (4 PRIMARY + MORE FILTERS COLLAPSE) ---------- */}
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
            aria-label="Updating passed students filters"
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
            <Filter size={16} /> Passed Students Filters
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
              <RotateCcw size={14} /> Reset all 10 filters
            </button>
          </div>
        </div>

        {/* Primary Filters Row (4 Essential Controls: Date Range, Brand, Region, Campus Name) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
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
            aria-label="Brand"
            value={filters.brand ?? ""}
            onChange={(e) => updateField("brand", e.target.value)}
          >
            <option value="">Brand: All Brands</option>
            {data.filterOptions.brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="Region"
            value={filters.region ?? ""}
            onChange={(e) => updateField("region", e.target.value)}
          >
            <option value="">Region: All Regions</option>
            {data.filterOptions.regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="Campus Name"
            value={filters.campusName ?? ""}
            onChange={(e) => updateField("campusName", e.target.value)}
          >
            <option value="">Campus Name: All Campuses</option>
            {data.filterOptions.campuses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SearchSelect>
        </div>

        {/* Collapsible Secondary Filters (6 Controls: Tier Name, Cluster, Province, City Name, Class Name, Student Name) */}
        {showMoreFilters && (
          <div className="more-filters-panel">
            <SearchSelect
              className="select"
              aria-label="Tier Name"
              value={filters.tierName ?? ""}
              onChange={(e) => updateField("tierName", e.target.value)}
            >
              <option value="">Tier Name: All Tiers</option>
              {data.filterOptions.tiers.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="Cluster"
              value={filters.cluster ?? ""}
              onChange={(e) => updateField("cluster", e.target.value)}
            >
              <option value="">Cluster: All Clusters</option>
              {data.filterOptions.clusters.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SearchSelect>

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
              aria-label="City Name"
              value={filters.cityName ?? ""}
              onChange={(e) => updateField("cityName", e.target.value)}
            >
              <option value="">City Name: All Cities</option>
              {data.filterOptions.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="Class Name"
              value={filters.className ?? ""}
              onChange={(e) => updateField("className", e.target.value)}
            >
              <option value="">Class Name: All Classes</option>
              {data.filterOptions.classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="Student Name"
              value={filters.studentName ?? ""}
              onChange={(e) => updateField("studentName", e.target.value)}
            >
              <option value="">Student Name: All Students</option>
              {data.filterOptions.students.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SearchSelect>
          </div>
        )}
      </div>

      {/* ---------- 2. TOP KPIs & TREND CHART ---------- */}
      {isEmpty ? (
        <div style={{ marginTop: 14 }}>
          <NoDataState message="No data available" />
        </div>
      ) : (
        <>
          <StorySection
            step={1}
            title="Pass-Out KPIs & Monthly Graduation Trend"
            question="How many students graduated and how does pass-out volume trend over time?"
            decision="Align alumni progression and higher-tier placement drives with peak graduation months."
          >
            <div className="grid-2">
              <Card
                title={
                  peakGradMonth
                    ? `Pass-Outs Peaked in ${peakGradMonth.month} (${fmt(peakGradMonth.passedCount)} Graduates)`
                    : "Students Passed Out Trend Over Time"
                }
                sub={`Monthly Passed Students across ${data.monthlyTrend.length} active months`}
                decision="Coordinate A-Level/college placement counseling ahead of peak graduation months."
              >
                <div style={{ width: "100%", height: 270 }}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                    <LineChart
                      data={data.monthlyTrend}
                      margin={{ top: 18, right: 20, left: -4, bottom: 4 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke={INK.grid}
                        strokeDasharray="3 6"
                      />
                      <XAxis
                        dataKey="month"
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
                              <div className="tip-row">
                                <span>Passed Students</span>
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
                      <Line
                        type="monotone"
                        dataKey="passedCount"
                        stroke={CHART[0]}
                        strokeWidth={3}
                        dot={{
                          r: 4.5,
                          fill: "#fff",
                          stroke: CHART[0],
                          strokeWidth: 2.5,
                        }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr",
                  gap: 14,
                  alignContent: "start",
                }}
              >
                <KpiCard
                  index={0}
                  label="Total Passed Students"
                  value={data.kpis.totalPassedStudents}
                  icon="cap"
                  variant="featured"
                  hint="Cumulative pass-outs across selected filters"
                  comparison={passedComp}
                />
                <KpiCard
                  index={1}
                  label="Avg Years to Pass Out"
                  value={data.kpis.avgYearsToPassOut}
                  format="dec1"
                  icon="book"
                  variant="gold"
                  hint="Average student tenure from admission to pass-out"
                  comparison={tenureComp}
                />
              </div>
            </div>
          </StorySection>

          {/* ---------- 3. ROW 1: BALANCED 2-COLUMN GRIDS FOR BRAND, REGION, CLUSTER & CLASS ---------- */}
          <StorySection
            step={2}
            title="Passed Students by Brand, Region Code, Cluster & Class"
            question="Which brands, regions, clusters, and classes produce the highest graduation volume?"
            decision="Target internal re-enrollment incentives toward top graduating classes and brands."
          >
            <div className="grid-2-even">
              <Card
                title={
                  topBrand
                    ? `${topBrand.name} Leads Brand Graduations (${topBrand.sharePct.toFixed(1)}%)`
                    : "Passed Students by Brand"
                }
                sub="Ranked brand graduation volume & % share"
                decision={
                  lowestBrand && lowestBrand.name !== topBrand?.name
                    ? `Review graduation tracking and cohort retention in ${lowestBrand.name} (${fmt(lowestBrand.count)} graduates).`
                    : "Track cohort completion across brands."
                }
              >
                <RankedShareTable
                  dimensionLabel="Brand"
                  rows={data.byBrand}
                  grandTotalCount={data.kpis.totalPassedStudents}
                />
              </Card>

              <Card
                title={
                  topRegion
                    ? `${topRegion.name} Region Produces ${topRegion.sharePct.toFixed(1)}% of Graduates`
                    : "Passed Students by Region Code"
                }
                sub="NR, CR, and SR graduation split"
                decision={
                  topRegion
                    ? `Expand higher-tier feeder pathways in ${topRegion.name} (${fmt(topRegion.count)} graduates).`
                    : "Expand higher-tier feeder pathways across regions."
                }
              >
                <RankedShareTable
                  dimensionLabel="Region Code"
                  rows={data.byRegion}
                  grandTotalCount={data.kpis.totalPassedStudents}
                />
              </Card>
            </div>

            <div className="grid-2-even" style={{ marginTop: 14 }}>
              <Card
                title={
                  topCluster
                    ? `${topCluster.name} Cluster Leads Completions (${fmt(topCluster.count)} Students)`
                    : "Passed Students by Cluster"
                }
                sub="Cluster graduation share breakdown"
                decision="Benchmark academic progression practices from top-performing clusters."
              >
                <RankedShareTable
                  dimensionLabel="Cluster"
                  rows={data.byCluster}
                  grandTotalCount={data.kpis.totalPassedStudents}
                />
              </Card>

              <Card
                title={
                  topClass
                    ? `${topClass.name} Is #1 Graduating Class (${topClass.sharePct.toFixed(1)}%)`
                    : "Passed Students by Class Name"
                }
                sub="Pass-out distribution across graduating classes"
                decision={
                  topClass
                    ? `Prioritize alumni transition scholarships for ${topClass.name} (${fmt(topClass.count)} students).`
                    : "Prioritize alumni transition scholarships for graduating classes."
                }
              >
                <RankedShareTable
                  dimensionLabel="Class Name"
                  rows={data.byClassName}
                  grandTotalCount={data.kpis.totalPassedStudents}
                />
              </Card>
            </div>
          </StorySection>

          {/* ---------- 4. ROW 2: 2 RANKED BREAKDOWN TABLES (CAMPUS & CAMPUS CITY) ---------- */}
          <StorySection
            step={3}
            title="Passed Students by Campus & Campus City"
            question="Which campuses and cities lead in student completions?"
            decision="Deploy college counseling and alumni referrals at top graduating campuses."
          >
            <div className="grid-2-even">
              <Card
                title={
                  topCampus
                    ? `${topCampus.name} Tops Campus Graduations (${fmt(topCampus.count)} Students)`
                    : "Passed Students by Campus"
                }
                sub="Top campuses by passed-out student volume"
                decision={
                  topCampus
                    ? `Engage ${topCampus.name} graduates for sibling and next-tier referrals.`
                    : "Engage top graduating campuses for referrals."
                }
              >
                <RankedShareTable
                  dimensionLabel="Campus"
                  rows={data.byCampus}
                  grandTotalCount={data.kpis.totalPassedStudents}
                />
              </Card>

              <Card
                title={
                  topCity
                    ? `${topCity.name} Leads City Completions (${topCity.sharePct.toFixed(1)}% Share)`
                    : "Passed Students by Campus City"
                }
                sub="City-level graduation distribution"
                decision={
                  topCity
                    ? `Strengthen college/university placement partnerships in ${topCity.name}.`
                    : "Strengthen local placement partnerships in top cities."
                }
              >
                <RankedShareTable
                  dimensionLabel="Campus City"
                  rows={data.byCity}
                  grandTotalCount={data.kpis.totalPassedStudents}
                />
              </Card>
            </div>
          </StorySection>

          {/* ---------- 5. ROW 3: TIER DONUT & PROVINCE DONUT ---------- */}
          <StorySection
            step={4}
            title="Academic Tier & Provincial Share"
            question="Which academic tiers and provinces account for the largest shares?"
            decision="Balance higher-tier program capacity across dominant tiers and provinces."
          >
            <div className="grid-2-even">
              <Card
                title={
                  topTier
                    ? `${topTier.name.replace("Northstar ", "")} Leads Tier Completions (${topTier.sharePct.toFixed(1)}%)`
                    : "Passed Students by Tier Name"
                }
                sub="Share across academic tiers"
                decision="Track cross-tier retention from foundational to senior qualification tiers."
              >
                <Donut
                  data={data.byTierName.map((t) => ({
                    name: t.name.replace("Northstar ", ""),
                    value: t.count,
                  }))}
                  colors={[
                    CHART[0],
                    CHART[1],
                    CHART[2],
                    CHART[3],
                    CHART[4],
                    CHART[5],
                  ]}
                  centerLabel="Passed Students"
                  unit="Students"
                />
              </Card>

              <Card
                title={
                  topProvince
                    ? `${topProvince.name} Accounts for ${topProvince.sharePct.toFixed(1)}% of Graduates`
                    : "Passed Students by Province"
                }
                sub="Provincial graduation distribution"
                decision="Ensure provincial graduation records are synced across all regional campuses."
              >
                <Donut
                  data={data.byProvince.map((p) => ({
                    name: p.name,
                    value: p.count,
                  }))}
                  colors={[CHART[0], CHART[1], CHART[2], CHART[4]]}
                  centerLabel="Passed Students"
                  unit="Students"
                />
              </Card>
            </div>
          </StorySection>

          {/* ---------- 6. FULL-WIDTH BOTTOM TABLE: RAW DATA BY STUDENT ---------- */}
          <StorySection
            step={5}
            title="Raw Data by Student"
            question="Individual passed-out student completion ledger"
          >
            <Card
              className="student-summary-card"
              title="Raw Data by Student"
              sub={`Showing ${searchedRows.length} student graduation records`}
              right={
                <div className="student-summary-search">
                  <Search size={15} style={{ color: "var(--muted)", flexShrink: 0 }} />
                  <input
                    type="search"
                    value={tableSearch}
                    onChange={(e) => {
                      setTableSearch(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Search student, brand, campus, class..."
                    aria-label="Search passed students table"
                    className="student-summary-search-input"
                  />
                </div>
              }
            >
              <div className="table-wrap wide-table mobile-cards">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Student Name</th>
                      <th>Brand</th>
                      <th>Region</th>
                      <th>Tier</th>
                      <th>Cluster</th>
                      <th>Campus</th>
                      <th>Class</th>
                      <th>Admitted</th>
                      <th>Passed</th>
                      <th className="r">Tenure</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRows.map((row, idx) => (
                      <tr key={`${row.studentId}-${row.passedDate}-${idx}`}>
                        <td className="mobile-primary" data-label="Student Name">
                          <b>{row.studentName}</b>
                        </td>
                        <td data-label="Brand">
                          <span className="pill good">{row.brand}</span>
                        </td>
                        <td data-label="Region">{row.region}</td>
                        <td data-label="Tier">{row.tier}</td>
                        <td data-label="Cluster">{row.cluster}</td>
                        <td data-label="Campus">{row.campusName}</td>
                        <td data-label="Class">
                          <b>{row.className}</b>
                        </td>
                        <td data-label="Admission Date">{row.admissionDate}</td>
                        <td data-label="Passed Date">{row.passedDate}</td>
                        <td className="r num" data-label="Duration">
                          <b>{row.durationLabel}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pager">
                <span style={{ marginRight: "auto" }}>
                  Showing {searchedRows.length === 0 ? 0 : page * pageSize + 1}–
                  {Math.min((page + 1) * pageSize, searchedRows.length)} of{" "}
                  {fmt(searchedRows.length)} records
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
        Intelligence · Data updated till {data.meta.dataUpdatedTill} · Live Data
        • sample data
      </p>
    </>
  );
}

