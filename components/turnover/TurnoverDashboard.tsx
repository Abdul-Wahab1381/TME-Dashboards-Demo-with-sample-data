"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { DataNotes } from "@/components/ui/DataNotice";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { Donut } from "@/components/charts/Charts";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import InfoTooltip from "@/components/ui/InfoTooltip";
import StorySection, { Card } from "@/components/ui/StorySection";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { authFetch } from "@/lib/auth-fetch";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import { completeMonths, computeSeriesForecast, type ForecastPoint } from "@/lib/forecast";
import { resolveTooltipMeta } from "@/lib/tooltip-registry";
import { replaceUrlParams } from "@/lib/url-filters";
import type {
  TurnoverDashboardData,
  TurnoverDimensionKey,
  TurnoverFilterParams,
} from "@/lib/data/turnover/types";
import { fmt } from "@/lib/format";
import { CHART, INK } from "@/lib/theme";

function NoDataBox({ height = 220 }: { height?: number }) {
  return <NoDataState height={height} />;
}

const DIMENSION_LABELS: Record<TurnoverDimensionKey, string> = {
  Designation: "Designation",
  Department: "Department",
  BrandName: "Brand Name",
  CampusName: "Campus Name",
  EmploymentType: "Employment Type",
  RegionCode: "Region Code",
};

export default function TurnoverDashboard({
  initialData,
  initialFilters,
  initialDimension = "Designation",
  fallbackForecastSeries = [],
}: {
  initialData: TurnoverDashboardData;
  initialFilters?: TurnoverFilterParams;
  initialDimension?: TurnoverDimensionKey;
  fallbackForecastSeries?: ForecastPoint[];
}) {
  const [filters, setFilters] = useState<TurnoverFilterParams>(
    () => initialFilters ?? {},
  );
  const [data, setData] = useState<TurnoverDashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(
    initialData.meta.error ?? null,
  );
  const [selectedDimension, setSelectedDimension] =
    useState<TurnoverDimensionKey>(initialDimension);
  const [expandedProvinces, setExpandedProvinces] = useState<
    Record<string, boolean>
  >({ Punjab: true, ICT: true });

  const [tableSearch, setTableSearch] = useState("");
  const [showMoreFilters, setShowMoreFilters] = useState(() =>
    Boolean(
      initialFilters?.provinceName ||
        initialFilters?.campusCityName ||
        initialFilters?.designation ||
        initialFilters?.employmentType,
    ),
  );
  const [page, setPage] = useState(0);
  const pageSize = 8;
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  function syncUrl(
    next: TurnoverFilterParams,
    dim: TurnoverDimensionKey = selectedDimension,
  ) {
    replaceUrlParams({
      regionCode: next.regionCode,
      brandName: next.brandName,
      campusName: next.campusName,
      department: next.department,
      provinceName: next.provinceName,
      campusCityName: next.campusCityName,
      designation: next.designation,
      employmentType: next.employmentType,
      dimension: dim !== "Designation" ? dim : undefined,
    });
  }

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function applyFilters(next: TurnoverFilterParams) {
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
      if (next.brandName) qs.set("brandName", next.brandName);
      if (next.campusName) qs.set("campusName", next.campusName);
      if (next.provinceName) qs.set("provinceName", next.provinceName);
      if (next.campusCityName) qs.set("campusCityName", next.campusCityName);
      if (next.department) qs.set("department", next.department);
      if (next.designation) qs.set("designation", next.designation);
      if (next.employmentType) qs.set("employmentType", next.employmentType);
      if (next.regionCode) qs.set("regionCode", next.regionCode);

      const res = await authFetch(`/api/dashboards/turnover?${qs.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = (await res.json()) as TurnoverDashboardData;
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

  function updateField<K extends keyof TurnoverFilterParams>(
    key: K,
    value: TurnoverFilterParams[K],
  ) {
    applyFilters({ ...filters, [key]: value || undefined });
  }

  function resetAll() {
    applyFilters({});
    setTableSearch("");
    replaceUrlParams({
      dimension:
        selectedDimension !== "Designation" ? selectedDimension : undefined,
    });
  }

  const isEmpty = data.currentMonthKpis.headcount.current === 0;
  const secondaryActiveCount = [
    filters.provinceName,
    filters.campusCityName,
    filters.designation,
    filters.employmentType,
  ].filter(Boolean).length;
  const activeDimRows = data.dimensionBreakdowns[selectedDimension] ?? [];
  const k = data.currentMonthKpis;
  const highestAttritionRegion = [...data.regionAttritionTable].sort(
    (a, b) => b.attritionPct - a.attritionPct,
  )[0];
  const topDeptByHc = data.dimensionBreakdowns.Department?.[0];

  const searchedStaff = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return data.employeeDetailRows;
    return data.employeeDetailRows.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.designation.toLowerCase().includes(q) ||
        r.campusName.toLowerCase().includes(q) ||
        r.campusCity.toLowerCase().includes(q),
    );
  }, [data.employeeDetailRows, tableSearch]);

  const totalPages = Math.max(1, Math.ceil(searchedStaff.length / pageSize));
  const pagedStaff = searchedStaff.slice(
    page * pageSize,
    page * pageSize + pageSize,
  );

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          Finance & HR Dashboards / <b>NSE Turnover Dashboard</b>
        </div>
        <div className="topbar-right">
          <DataStatusBadge
            hasData={!isEmpty}
            projectId={data.meta.projectId}
          />
          <span className="badge">
            <Clock size={13} /> Data till {data.meta.dataUpdatedTill} ·{" "}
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
            Workforce Retention · Headcount, Joiners, Leavers & Attrition
          </div>
          <h1>NSE Turnover Dashboard</h1>
          <p className="hero-lead">
            {isEmpty ? (
              <>
                No data available for the selected criteria. Reset or adjust
                workforce filters below to inspect sample data turnover
                analytics.
              </>
            ) : (
              <>
                Active workforce stands at <b>{fmt(k.headcount.current)}</b>{" "}
                employees for <b>{data.meta.currentMonthLabel}</b>, with{" "}
                <b>{fmt(k.newJoiners.current)} New Joiners</b>,{" "}
                <b>{fmt(k.leavers.current)} Leavers</b>, and a monthly attrition
                rate of <b>{k.attritionPct.current}%</b>.
              </>
            )}
          </p>
          <div className="hero-tags">
            <span className="hero-tag">
              <Users size={15} /> Headcount{" "}
              <b>{isEmpty ? "0" : fmt(k.headcount.current)}</b>
            </span>
            <span className="hero-tag">
              <UserPlus size={15} /> New Joiners{" "}
              <b>{isEmpty ? "0" : fmt(k.newJoiners.current)}</b>
            </span>
            <span className="hero-tag warn">
              <UserMinus size={15} /> Leavers{" "}
              <b>{isEmpty ? "0" : fmt(k.leavers.current)}</b>
            </span>
            <span className="hero-tag">
              <TrendingDown size={15} /> Attrition{" "}
              <b>{isEmpty ? "0%" : `${k.attritionPct.current}%`}</b>
            </span>
          </div>
        </div>

        <div className="hero-points">
          <div className="hero-point">
            <Users size={18} />
            <div>
              <b>Current Month: {data.meta.currentMonthLabel}</b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {isEmpty
                  ? "No data available for the selected criteria."
                  : `Net workforce movement of ${k.newJoiners.current - k.leavers.current >= 0 ? `+${fmt(k.newJoiners.current - k.leavers.current)}` : fmt(k.newJoiners.current - k.leavers.current)} staff this month.`}
              </div>
            </div>
          </div>
          <div className="hero-point">
            <TrendingDown size={18} />
            <div>
              <b>Monthly Attrition Rate ({k.attritionPct.current}%)</b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {isEmpty
                  ? "No data available for the selected criteria."
                  : `Compared against ${k.attritionPct.prev}% in the previous month (${k.attritionPct.deltaPts >= 0 ? `+${k.attritionPct.deltaPts}` : k.attritionPct.deltaPts} pts).`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 2-MINUTE EXECUTIVE BRIEF ---------- */}
      <ExecutiveBrief
        title="Workforce Turnover Executive Brief — 2-Minute Summary"
        subtitle={`Live HR & headcount synthesis for ${data.meta.currentMonthLabel} from sample data`}
        items={
          isEmpty
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Rows",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Clear
                      active brand, campus, or department filters to view live
                      workforce records.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone:
                    k.newJoiners.current >= k.leavers.current ? "green" : "red",
                  badge: `${k.newJoiners.current - k.leavers.current >= 0 ? `+${fmt(k.newJoiners.current - k.leavers.current)}` : fmt(k.newJoiners.current - k.leavers.current)} Net Staff`,
                  text: (
                    <>
                      <b>Hiring vs. Exits Velocity:</b> Logged{" "}
                      <b>{fmt(k.newJoiners.current)}</b> New Joiners against{" "}
                      <b>{fmt(k.leavers.current)}</b> Leavers in{" "}
                      <b>{data.meta.currentMonthLabel}</b>.
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: `${fmt(k.headcount.current)} Active Staff`,
                  text: (
                    <>
                      <b>Workforce Standing:</b> Total active headcount stands
                      at <b>{fmt(k.headcount.current)}</b> (
                      {k.headcount.deltaPct >= 0
                        ? `+${k.headcount.deltaPct}%`
                        : `${k.headcount.deltaPct}%`}{" "}
                      vs. prior month)
                      {topDeptByHc
                        ? `, led by ${topDeptByHc.dimensionValue} (${fmt(topDeptByHc.headcount)} staff)`
                        : ""}
                      .
                    </>
                  ),
                },
                {
                  tone: k.attritionPct.current > 2 ? "red" : "amber",
                  badge: `${k.attritionPct.current}% Attrition`,
                  text: (
                    <>
                      <b>Regional Attrition Watchlist:</b> Monthly attrition is{" "}
                      <b>{k.attritionPct.current}%</b>
                      {highestAttritionRegion
                        ? `; highest regional turnover is in ${highestAttritionRegion.regionCode} (${highestAttritionRegion.attritionPct}% · ${fmt(highestAttritionRegion.leavers)} leavers)`
                        : ""}
                      .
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
              data.monthlyAnalysis.length >= 2
                ? data.monthlyAnalysis.map((m) => ({ label: m.month, value: m.attritionPct }))
                : fallbackForecastSeries,
            ),
          metricName: "Monthly Workforce Attrition Rate",
          unitType: "percent",
          higherIsBetter: false,
          nextPeriodLabel: "Next Month",
        })}
      />

      {/* ---------- NEXT STEPS ---------- */}
      <NextStepsBrief
        title="Workforce Turnover Next Steps"
        subtitle={`Priority attrition retention, regional exit reviews & hiring pipeline actions (${data.meta.currentMonthLabel})`}
        items={(() => {
          if (isEmpty) return [];
          const items: NextStepItem[] = [];
          if (highestAttritionRegion) {
            items.push({
              priority: highestAttritionRegion.attritionPct > 2 ? "High" : "Medium",
              action: `Launch retention review in ${highestAttritionRegion.regionCode} region`,
              detail: `Highest regional attrition rate at ${highestAttritionRegion.attritionPct}% (${fmt(highestAttritionRegion.leavers)} leavers vs ${k.attritionPct.current}% overall rate).`,
              metricTag: `${highestAttritionRegion.attritionPct}% attrition`,
            });
          }
          if (k.leavers.current > k.newJoiners.current) {
            items.push({
              priority: "High",
              action: `Accelerate hiring to offset net staff deficit (${fmt(k.leavers.current)} leavers vs ${fmt(k.newJoiners.current)} joiners)`,
              detail: `Exits exceeded onboarding in ${data.meta.currentMonthLabel}; prioritize replacement requisitions across high-volume roles.`,
              metricTag: `-${fmt(k.leavers.current - k.newJoiners.current)} net`,
            });
          } else if (topDeptByHc) {
            items.push({
              priority: "Medium",
              action: `Monitor exit drivers in largest unit (${topDeptByHc.dimensionValue})`,
              detail: `${topDeptByHc.dimensionValue} carries ${fmt(topDeptByHc.headcount)} active staff (${fmt(k.headcount.current)} total active headcount).`,
              metricTag: `${fmt(topDeptByHc.headcount)} staff`,
            });
          }
          items.push({
            priority: "Watch",
            action: `Conduct structured exit interviews for ${fmt(k.leavers.current)} recent leavers`,
            detail: `Current monthly attrition stands at ${k.attritionPct.current}% (prev month ${k.attritionPct.prev}%); track voluntary vs involuntary exit causes.`,
            metricTag: `${fmt(k.leavers.current)} leavers`,
          });
          return items;
        })()}
        methodologyTip="Prioritizes the highest-attrition region, months where leavers outpace new joiners, and exit-interview follow-ups."
      />

      {/* ---------- 1. 8 TOP FILTER DROPDOWNS (4 PRIMARY + MORE FILTERS COLLAPSE) ---------- */}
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
            aria-label="Updating turnover filters"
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
            <Filter size={16} /> Workforce Turnover Filters
          </span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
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

        {/* Primary Filters Row (4 Essential Controls: RegionCode, BrandName, CampusName, Department) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 10,
          }}
        >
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
            aria-label="BrandName"
            value={filters.brandName ?? ""}
            onChange={(e) => updateField("brandName", e.target.value)}
          >
            <option value="">BrandName: All Brands</option>
            {data.filterOptions.brands.map((b) => (
              <option key={b} value={b}>
                {b}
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
            aria-label="Department"
            value={filters.department ?? ""}
            onChange={(e) => updateField("department", e.target.value)}
          >
            <option value="">Department: All Departments</option>
            {data.filterOptions.departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </SearchSelect>
        </div>

        {/* Collapsible Secondary Filters (4 Controls: ProvinceName, CampusCityName, Designation, EmploymentType) */}
        {showMoreFilters && (
          <div className="more-filters-panel">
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
              aria-label="Designation"
              value={filters.designation ?? ""}
              onChange={(e) => updateField("designation", e.target.value)}
            >
              <option value="">Designation: All Designations</option>
              {data.filterOptions.designations.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </SearchSelect>

            <SearchSelect
              className="select"
              aria-label="EmploymentType"
              value={filters.employmentType ?? ""}
              onChange={(e) => updateField("employmentType", e.target.value)}
            >
              <option value="">EmploymentType: All Types</option>
              {data.filterOptions.employmentTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SearchSelect>
          </div>
        )}
      </div>

      {/* ---------- 2. CURRENT MONTH KPI ROW ---------- */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <span className="badge gold">
          Current Month: {data.meta.currentMonthLabel}
        </span>
      </div>

      <div className="kpi-grid kpi-4">
        <div className="kpi featured">
          <div className="kpi-top">
            <span className="kpi-label">Headcount</span>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: "auto" }}>
              {!isEmpty && (
                k.headcount.prev > 0 ? (
                  <span className={`pill ${k.headcount.deltaPct >= 0 ? "good" : "bad"} num`}>
                    {k.headcount.deltaPct >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                    {k.headcount.deltaPct >= 0 ? `+${k.headcount.deltaPct}%` : `${k.headcount.deltaPct}%`} vs before
                  </span>
                ) : (
                  <span className="pill num">No prior period</span>
                )
              )}
              <InfoTooltip
                title="Headcount"
                whatItShows={resolveTooltipMeta("Headcount").whatItShows}
                howCalculated={resolveTooltipMeta("Headcount").howCalculated}
                variant="on-dark"
              />
            </div>
          </div>
          <div className="kpi-value num">
            {isEmpty ? "No data" : fmt(k.headcount.current)}
          </div>
          <div className="kpi-hint num">
            {isEmpty ? "—" : `Prev month: ${fmt(k.headcount.prev)}`}
          </div>
        </div>

        <div className="kpi gold">
          <div className="kpi-top">
            <span className="kpi-label">New Joiners</span>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: "auto" }}>
              {!isEmpty && (
                k.newJoiners.prev > 0 ? (
                  <span className={`pill ${k.newJoiners.deltaPct >= 0 ? "good" : "warn"} num`}>
                    {k.newJoiners.deltaPct >= 0 ? "+" : ""}
                    {k.newJoiners.deltaPct}% vs before
                  </span>
                ) : (
                  <span className="pill num">No prior period</span>
                )
              )}
              <InfoTooltip
                title="New Joiners"
                whatItShows={resolveTooltipMeta("New Joiners").whatItShows}
                howCalculated={resolveTooltipMeta("New Joiners").howCalculated}
                variant="on-dark"
              />
            </div>
          </div>
          <div className="kpi-value num">
            {isEmpty ? "No data" : fmt(k.newJoiners.current)}
          </div>
          <div className="kpi-hint num">
            {isEmpty ? "—" : `Prev month: ${fmt(k.newJoiners.prev)}`}
          </div>
        </div>

        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-label">Leavers</span>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: "auto" }}>
              {!isEmpty && (
                k.leavers.prev > 0 ? (
                  <span className={`pill ${k.leavers.deltaPct <= 0 ? "good" : "bad"} num`}>
                    {k.leavers.deltaPct <= 0 ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}
                    {k.leavers.deltaPct > 0 ? `+${k.leavers.deltaPct}%` : `${k.leavers.deltaPct}%`} vs before
                  </span>
                ) : (
                  <span className="pill num">No prior period</span>
                )
              )}
              <InfoTooltip
                title="Leavers"
                whatItShows={resolveTooltipMeta("Leavers").whatItShows}
                howCalculated={resolveTooltipMeta("Leavers").howCalculated}
              />
            </div>
          </div>
          <div className="kpi-value num">
            {isEmpty ? "No data" : fmt(k.leavers.current)}
          </div>
          <div className="kpi-hint num">
            {isEmpty ? "—" : `Prev month: ${fmt(k.leavers.prev)}`}
          </div>
        </div>

        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-label">Attrition %</span>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: "auto" }}>
              {!isEmpty && (
                k.attritionPct.prev > 0 || k.attritionPct.current > 0 ? (
                  <span className={`pill ${k.attritionPct.deltaPts <= 0 ? "good" : "bad"} num`}>
                    {k.attritionPct.deltaPts > 0 ? `+${k.attritionPct.deltaPts}` : k.attritionPct.deltaPts} pts vs before
                  </span>
                ) : (
                  <span className="pill num">No prior period</span>
                )
              )}
              <InfoTooltip
                title="Attrition %"
                whatItShows={resolveTooltipMeta("Attrition %").whatItShows}
                howCalculated={resolveTooltipMeta("Attrition %").howCalculated}
              />
            </div>
          </div>
          <div className="kpi-value num">
            {isEmpty ? "No data" : `${k.attritionPct.current}%`}
          </div>
          <div className="kpi-hint num">
            {isEmpty ? "—" : `Prev month: ${k.attritionPct.prev}%`}
          </div>
        </div>
      </div>

      {/* ---------- 3. 3 FULL-WIDTH TREND CHARTS ---------- */}
      <StorySection
        step={1}
        title="Monthly Headcount, Joiners vs. Leavers & Attrition % Trends"
        question="How have headcount, onboarding, exits, and attrition evolved across 2026?"
        decision="Accelerate hiring pipelines in months where leavers outpace new joiners."
      >
        <div style={{ display: "grid", gap: 16 }}>
          {/* Chart 1: Monthly Headcount Analysis */}
          <Card
            title={
              isEmpty
                ? "Monthly Headcount Analysis"
                : `Active Headcount Stands at ${fmt(k.headcount.current)} in ${data.meta.currentMonthLabel} (${k.headcount.deltaPct >= 0 ? `+${k.headcount.deltaPct}%` : `${k.headcount.deltaPct}%`} vs Prior Mo)`
            }
            sub="Active employee headcount trajectory across 2026"
            decision="Track monthly headcount against approved campus staffing budgets."
          >
            {isEmpty ? (
              <NoDataBox height={250} />
            ) : (
              <div style={{ width: "100%", height: 250 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                  <LineChart
                    data={data.monthlyAnalysis}
                    margin={{ top: 18, right: 20, left: 0, bottom: 4 }}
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
                      domain={["auto", "auto"]}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="tip">
                            <div className="tip-title">{label}</div>
                            <div className="tip-row">
                              <span>Headcount</span>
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
                      dataKey="headcount"
                      name="Headcount"
                      stroke={CHART[0]}
                      strokeWidth={3}
                      dot={{
                        r: 4,
                        fill: "#fff",
                        stroke: CHART[0],
                        strokeWidth: 2,
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* Chart 2: Monthly New Joiners & Leavers Comparison */}
          <Card
            title={
              isEmpty
                ? "Monthly New Joiners & Leavers Comparison"
                : `${data.meta.currentMonthLabel} Hiring vs Exits: ${fmt(k.newJoiners.current)} New Joiners vs ${fmt(k.leavers.current)} Leavers`
            }
            sub="Grouped bar comparison of monthly onboarding vs staff departures"
            decision={
              k.newJoiners.current >= k.leavers.current
                ? "Maintain positive net hiring momentum across priority academic roles."
                : "Fast-track replacement hiring where monthly exits exceed new joiners."
            }
          >
            {isEmpty ? (
              <NoDataBox height={250} />
            ) : (
              <>
                <div style={{ width: "100%", height: 250 }}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                    <BarChart
                      data={data.monthlyAnalysis}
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
                              {payload.map((p) => (
                                <div key={p.name} className="tip-row">
                                  <span>{p.name}</span>
                                  <b className="num">
                                    {Number(p.value ?? 0).toLocaleString(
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
                        dataKey="newJoiners"
                        name="NewJoiners"
                        fill={CHART[0]}
                        radius={[5, 5, 0, 0]}
                        barSize={18}
                      />
                      <Bar
                        dataKey="leavers"
                        name="Leavers"
                        fill={CHART[3]}
                        radius={[5, 5, 0, 0]}
                        barSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="legend" style={{ justifyContent: "center" }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    NewJoiners
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[3] }} />
                    Leavers
                  </span>
                </div>
              </>
            )}
          </Card>

          {/* Chart 3: Monthly Attrition % Trend */}
          <Card
            title={
              isEmpty
                ? "Monthly Attrition % Trend"
                : `Monthly Attrition at ${k.attritionPct.current}% in ${data.meta.currentMonthLabel} (${k.attritionPct.deltaPts >= 0 ? `+${k.attritionPct.deltaPts}` : k.attritionPct.deltaPts} pts vs Prior Mo)`
            }
            sub="Monthly Leavers as a percentage of active Headcount"
            decision="Investigate exit interview drivers in any month where attrition exceeds 2.0%."
          >
            {isEmpty ? (
              <NoDataBox height={240} />
            ) : (
              <div style={{ width: "100%", height: 240 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                  <LineChart
                    data={data.monthlyAnalysis}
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
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="tip">
                            <div className="tip-title">{label}</div>
                            <div className="tip-row">
                              <span>Attrition %</span>
                              <b className="num">{String(payload[0].value)}%</b>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="attritionPct"
                      name="Attrition %"
                      stroke={CHART[1]}
                      strokeWidth={3}
                      dot={{
                        r: 4,
                        fill: "#fff",
                        stroke: CHART[1],
                        strokeWidth: 2,
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      </StorySection>

      {/* ---------- 4. 2-COLUMN ROW: MONTHLY TABLE + GENDER DONUT ---------- */}
      <StorySection
        step={2}
        title="Monthly Analysis Ledger & Gender Diversity"
        question="Month-by-month headcount ledger and workforce gender split"
      >
        <div className="grid-2">
          <Card
            title="Monthly Analysis"
            sub="Month, Headcount, New Joiners, Leavers, Net Change, Attrition %"
          >
            {isEmpty ? (
              <NoDataBox height={260} />
            ) : (
              <div
                className={
                  data.monthlyAnalysis.length > 12
                    ? "table-wrap wide-table mobile-cards desktop-scroll"
                    : "table-wrap wide-table mobile-cards"
                }
              >
                <table className="table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th className="r">Headcount</th>
                      <th className="r">New Joiners</th>
                      <th className="r">Leavers</th>
                      <th className="r">Net Change</th>
                      <th className="r">Attrition %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.monthlyAnalysis.map((row) => (
                      <tr key={row.month}>
                        <td className="mobile-primary" data-label="Month">
                          <b>{row.month}</b>
                        </td>
                        <td className="r num" data-label="Headcount">
                          <b>{fmt(row.headcount)}</b>
                        </td>
                        <td className="r num" style={{ color: "var(--good)" }} data-label="New Joiners">
                          +{fmt(row.newJoiners)}
                        </td>
                        <td className="r num" style={{ color: "var(--bad)" }} data-label="Leavers">
                          -{fmt(row.leavers)}
                        </td>
                        <td className="r num" data-label="Net Change">
                          <span
                            className={`pill ${row.netChange >= 0 ? "good" : "bad"}`}
                          >
                            {row.netChange >= 0
                              ? `+${row.netChange}`
                              : row.netChange}
                          </span>
                        </td>
                        <td className="r num" data-label="Attrition %">{row.attritionPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card
            className="fill"
            title={
              isEmpty || data.genderDistribution.length === 0
                ? "Headcount Dist. By Gender"
                : `${data.genderDistribution[0].name} Staff Lead Workforce Share (${fmt(data.genderDistribution[0].value)} Employees)`
            }
            sub="Female vs. Male representation across NSE campuses"
            decision="Track gender balance across academic and administrative hiring pipelines."
          >
            {isEmpty ? (
              <NoDataBox height={260} />
            ) : (
              <Donut
                data={data.genderDistribution}
                colors={[CHART[0], CHART[1]]}
                centerLabel="Active Staff"
                unit="Employees"
              />
            )}
          </Card>
        </div>
      </StorySection>

      {/* ---------- 5. INTERACTIVE DYNAMIC DIMENSION SECTION ---------- */}
      <StorySection
        step={3}
        title={`Dynamic Dimension Explorer — ${DIMENSION_LABELS[selectedDimension]}`}
        question="Switch dimension dynamically to inspect Headcount, Leavers, and New Joiners"
        decision={`Focus retention reviews on the ${DIMENSION_LABELS[selectedDimension]} groups with the highest exit volume.`}
      >
        <div
          className="filters"
          style={{ marginTop: 0, marginBottom: 14 }}
          role="region"
          aria-label="Dynamic dimension selector"
        >
          <span className="filters-label">
            <SlidersHorizontal size={16} /> Filter For Charts Below · Dimension:
          </span>
          <SearchSelect
            className="select"
            aria-label="Dimension"
            value={selectedDimension}
            onChange={(e) => {
              const nextDim = e.target.value as TurnoverDimensionKey;
              setSelectedDimension(nextDim);
              syncUrl(filters, nextDim);
            }}
          >
            <option value="Designation">Dimension: Designation</option>
            <option value="Department">Dimension: Department</option>
            <option value="BrandName">Dimension: BrandName</option>
            <option value="CampusName">Dimension: CampusName</option>
            <option value="EmploymentType">Dimension: EmploymentType</option>
            <option value="RegionCode">Dimension: RegionCode</option>
          </SearchSelect>
        </div>

        <Card
          title={
            isEmpty || activeDimRows.length === 0
              ? `This Month Headcount By ${DIMENSION_LABELS[selectedDimension]}`
              : `${activeDimRows[0].dimensionValue} Leads ${DIMENSION_LABELS[selectedDimension]} Headcount (${fmt(activeDimRows[0].headcount)} Staff)`
          }
          sub={`Active Headcount grouped by ${DIMENSION_LABELS[selectedDimension]}`}
          decision={
            activeDimRows[0]
              ? `Monitor hiring and retention capacity in ${activeDimRows[0].dimensionValue} (${fmt(activeDimRows[0].headcount)} active staff).`
              : `Monitor staffing capacity across ${DIMENSION_LABELS[selectedDimension]}.`
          }
        >
          {isEmpty ? (
            <NoDataBox height={265} />
          ) : (
            <div style={{ width: "100%", height: 265 }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                <BarChart
                  data={activeDimRows}
                  margin={{ top: 18, right: 18, left: -4, bottom: 4 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke={INK.grid}
                    strokeDasharray="3 6"
                  />
                  <XAxis
                    dataKey="dimensionValue"
                    stroke={INK.soft}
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
                            <span>Headcount</span>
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
                    dataKey="headcount"
                    name="Headcount"
                    fill={CHART[0]}
                    radius={[7, 7, 2, 2]}
                    maxBarSize={54}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="grid-2-even" style={{ marginTop: 16 }}>
          <Card
            title={`This Month Leavers By ${DIMENSION_LABELS[selectedDimension]}`}
            sub="Exits and attrition rate by selected dimension"
          >
            {isEmpty ? (
              <NoDataBox height={210} />
            ) : (
              <div
                className={
                  activeDimRows.length > 12
                    ? "table-wrap desktop-scroll"
                    : "table-wrap"
                }
              >
                <table className="table">
                  <thead>
                    <tr>
                      <th>{DIMENSION_LABELS[selectedDimension]}</th>
                      <th className="r">Leavers</th>
                      <th className="r">Attrition %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeDimRows.map((row) => (
                      <tr key={row.dimensionValue}>
                        <td>
                          <b>{row.dimensionValue}</b>
                        </td>
                        <td className="r num" style={{ color: "var(--bad)" }}>
                          <b>{fmt(row.leavers)}</b>
                        </td>
                        <td className="r num">{row.attritionPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card
            title={`This Month New Joiners By ${DIMENSION_LABELS[selectedDimension]}`}
            sub="Onboarding additions by selected dimension"
          >
            {isEmpty ? (
              <NoDataBox height={210} />
            ) : (
              <div
                className={
                  activeDimRows.length > 12
                    ? "table-wrap desktop-scroll"
                    : "table-wrap"
                }
              >
                <table className="table">
                  <thead>
                    <tr>
                      <th>{DIMENSION_LABELS[selectedDimension]}</th>
                      <th className="r">New Joiners</th>
                      <th className="r">Active Headcount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeDimRows.map((row) => (
                      <tr key={row.dimensionValue}>
                        <td>
                          <b>{row.dimensionValue}</b>
                        </td>
                        <td className="r num" style={{ color: "var(--good)" }}>
                          <b>+{fmt(row.newJoiners)}</b>
                        </td>
                        <td className="r num">{fmt(row.headcount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </StorySection>

      {/* ---------- 6. BOTTOM GEOGRAPHIC & EMPLOYEE DETAIL TABLES ---------- */}
      <StorySection
        step={4}
        title="Geographic Hierarchy, Regional Attrition & Employee Directory"
        question="Drill-down by Province -> City -> Campus and individual staff status"
      >
        <div style={{ display: "grid", gap: 14, minWidth: 0 }}>
          <Card
            title="This Month Headcount By Province, City, Campus and Region"
            sub="Click any Province to expand/collapse City and Campus headcount"
          >
            {isEmpty ? (
              <NoDataBox height={240} />
            ) : (
              <div className="table-wrap mobile-cards desktop-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Province / City / Campus</th>
                      <th>Region</th>
                      <th className="r">Headcount</th>
                      <th className="r">Joiners</th>
                      <th className="r">Leavers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.geoHierarchy.map((prov) => {
                      const open = Boolean(
                        expandedProvinces[prov.provinceName],
                      );
                      return (
                        <Fragment key={prov.provinceName}>
                          <tr
                            style={{
                              background: "var(--surface-2)",
                              cursor: "pointer",
                            }}
                            onClick={() =>
                              setExpandedProvinces((p) => ({
                                ...p,
                                [prov.provinceName]: !open,
                              }))
                            }
                          >
                            <td className="mobile-primary" data-label="Province">
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 6,
                                  fontWeight: 800,
                                  color: "var(--ink)",
                                }}
                              >
                                {open ? (
                                  <ChevronDown size={14} />
                                ) : (
                                  <ChevronRight size={14} />
                                )}
                                {prov.provinceName}
                              </span>
                            </td>
                            <td data-label="Region">All</td>
                            <td className="r num" data-label="Headcount">
                              <b>{fmt(prov.headcount)}</b>
                            </td>
                            <td className="r num" data-label="Joiners">+{prov.newJoiners}</td>
                            <td className="r num" data-label="Leavers">-{prov.leavers}</td>
                          </tr>
                          {open &&
                            prov.cities.map((ct) =>
                              ct.campuses.map((ca) => (
                                <tr key={`${prov.provinceName}-${ca.campusName}`}>
                                  <td className="mobile-primary" data-label="City / Campus" style={{ paddingLeft: 26 }}>
                                    <b>{ct.cityName}</b>
                                    {ca.campusName &&
                                    ca.campusName.trim().toLowerCase() !==
                                      ct.cityName.trim().toLowerCase()
                                      ? ` · ${ca.campusName}`
                                      : ""}
                                  </td>
                                  <td data-label="Region">{ca.regionCode}</td>
                                  <td className="r num" data-label="Headcount">
                                    {fmt(ca.headcount)}
                                  </td>
                                  <td
                                    className="r num"
                                    data-label="Joiners"
                                    style={{ color: "var(--good)" }}
                                  >
                                    +{ca.newJoiners}
                                  </td>
                                  <td
                                    className="r num"
                                    data-label="Leavers"
                                    style={{ color: "var(--bad)" }}
                                  >
                                    -{ca.leavers}
                                  </td>
                                </tr>
                              )),
                            )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card
            title="Regional Attrition Summary"
            sub="RegionCode, EmployeeCount, Leavers, Attrition %"
          >
            {isEmpty ? (
              <NoDataBox height={240} />
            ) : (
              <div className="table-wrap mobile-cards">
                <table className="table">
                  <thead>
                    <tr>
                      <th>RegionCode</th>
                      <th className="r">EmployeeCount</th>
                      <th className="r">Leavers</th>
                      <th className="r">Attrition %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.regionAttritionTable.map((row) => (
                      <tr key={row.regionCode}>
                        <td className="mobile-primary" data-label="Region">
                          <b>{row.regionCode}</b>
                        </td>
                        <td className="r num" data-label="Employees">
                          <b>{fmt(row.employeeCount)}</b>
                        </td>
                        <td className="r num" style={{ color: "var(--bad)" }} data-label="Leavers">
                          {fmt(row.leavers)}
                        </td>
                        <td className="r num" data-label="Attrition %">
                          <span className="pill warn">{row.attritionPct}%</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Full-Width Employee Detail Table */}
        <div style={{ marginTop: 16 }}>
          <Card
            className="student-summary-card"
            title="Employee Detail Table"
            sub="FullName, Department, Designation, EmploymentType, JobStatus, CampusName, CampusCity"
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
                  placeholder="Search employee name, dept, campus..."
                  aria-label="Search employee turnover table"
                  className="student-summary-search-input"
                />
              </div>
            }
          >
            {isEmpty ? (
              <NoDataBox height={180} />
            ) : (
              <>
                <div className="table-wrap wide-table mobile-cards">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Employee Name</th>
                        <th>Department</th>
                        <th>Designation</th>
                        <th>Emp Type</th>
                        <th>Status</th>
                        <th>Campus</th>
                        <th>City</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedStaff.map((row, idx) => (
                        <tr key={`${row.employeeId}-${idx}`}>
                          <td className="mobile-primary" data-label="Full Name">
                            <b>{row.fullName}</b>
                          </td>
                          <td data-label="Department">{row.department}</td>
                          <td data-label="Designation">{row.designation}</td>
                          <td data-label="Employment Type">{row.employmentType}</td>
                          <td data-label="Job Status">
                            <span
                              className={`pill ${
                                row.jobStatus === "Active"
                                  ? "good"
                                  : row.jobStatus.includes("Joiner")
                                    ? "warn"
                                    : "bad"
                              }`}
                            >
                              {row.jobStatus}
                            </span>
                          </td>
                          <td data-label="Campus Name">{row.campusName}</td>
                          <td data-label="Campus City">{row.campusCity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pager">
                  <span style={{ marginRight: "auto" }}>
                    Showing{" "}
                    {searchedStaff.length === 0 ? 0 : page * pageSize + 1}–
                    {Math.min((page + 1) * pageSize, searchedStaff.length)} of{" "}
                    {fmt(searchedStaff.length)} representative cohort records
                    {(data.employeeDetailTotal ?? 0) > data.employeeDetailRows.length
                      ? ` (first ${fmt(data.employeeDetailRows.length)} of ${fmt(data.employeeDetailTotal ?? 0)} staff, current staff first; use the filters above to see others)`
                      : ""}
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
                    onClick={() =>
                      setPage((p) => Math.min(totalPages - 1, p + 1))
                    }
                    disabled={page >= totalPages - 1}
                  >
                    Next
                  </button>
                </div>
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

