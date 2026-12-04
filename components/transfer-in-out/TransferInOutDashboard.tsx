"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { DataNotes } from "@/components/ui/DataNotice";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Clock,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  UserCheck,
  UserMinus,
} from "lucide-react";
import { MultiLineYAxisTick } from "@/components/charts/Charts";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import DatePresetBar from "@/components/ui/DatePresetBar";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import KpiCard from "@/components/ui/KpiCard";
import StorySection, { Card } from "@/components/ui/StorySection";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { authFetch } from "@/lib/auth-fetch";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import { completeMonths, computeSeriesForecast, type ForecastPoint } from "@/lib/forecast";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { buildDateUrlEntries, replaceUrlParams } from "@/lib/url-filters";
import type {
  TransferFilterParams,
  TransferInOutDashboardData,
} from "@/lib/data/transfer-in-out/types";
import { fmt } from "@/lib/format";
import { CHART, INK } from "@/lib/theme";

export default function TransferInOutDashboard({
  initialData,
  initialFilters,
  defaultDateRange,
  fullDateRange,
  fallbackForecastSeries = [],
}: {
  initialData: TransferInOutDashboardData;
  initialFilters?: TransferFilterParams;
  defaultDateRange?: { startDate: string; endDate: string };
  fullDateRange?: { startDate: string; endDate: string };
  fallbackForecastSeries?: ForecastPoint[];
}) {
  const effectiveDefaultRange = defaultDateRange ?? initialData.meta.dateRange;
  const effectiveFullRange = fullDateRange ?? initialData.meta.dateRange;

  const [filters, setFilters] = useState<TransferFilterParams>(() => ({
    region: initialFilters?.region,
    province: initialFilters?.province,
    city: initialFilters?.city,
    campus: initialFilters?.campus,
    startDate: initialFilters?.startDate ?? effectiveDefaultRange.startDate,
    endDate: initialFilters?.endDate ?? effectiveDefaultRange.endDate,
  }));
  const [data, setData] = useState<TransferInOutDashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(
    initialData.meta.error ?? null,
  );

  function syncUrl(next: TransferFilterParams) {
    const dateParams = buildDateUrlEntries({
      startDate: next.startDate,
      endDate: next.endDate,
      defaultRange: effectiveDefaultRange,
      fullRange: effectiveFullRange,
    });
    replaceUrlParams({
      region: next.region,
      province: next.province,
      city: next.city,
      campus: next.campus,
      ...dateParams,
    });
  }

  // Expandable drill-down state for Province -> City -> Campus pivot table
  const [expandedProvinces, setExpandedProvinces] = useState<
    Record<string, boolean>
  >({ ICT: true, Punjab: true });
  const [expandedCities, setExpandedCities] = useState<Record<string, boolean>>(
    { Islamabad: true, Gujranwala: true },
  );

  const [tableSearch, setTableSearch] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 8;
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function applyFilters(next: TransferFilterParams) {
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
      if (next.startDate) qs.set("startDate", next.startDate);
      if (next.endDate) qs.set("endDate", next.endDate);
      if (next.region) qs.set("region", next.region);
      if (next.province) qs.set("province", next.province);
      if (next.city) qs.set("city", next.city);
      if (next.campus) qs.set("campus", next.campus);

      const res = await authFetch(
        `/api/dashboards/transfer-in-out?${qs.toString()}`,
        { cache: "no-store", signal: controller.signal },
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = (await res.json()) as TransferInOutDashboardData;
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

  function updateField<K extends keyof TransferFilterParams>(
    key: K,
    value: TransferFilterParams[K],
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

  const maxCampusIn = Math.max(
    1,
    ...data.byCampus.map((c) => Math.max(c.studentsIn, c.studentsOut)),
  );
  const maxCityIn = Math.max(
    1,
    ...data.byCity.map((c) => Math.max(c.studentsIn, c.studentsOut)),
  );

  const searchedRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return data.transferSummaryRows;
    return data.transferSummaryRows.filter(
      (r) =>
        r.studentId.toLowerCase().includes(q) ||
        r.fullName.toLowerCase().includes(q) ||
        r.oldAdmissionNo.toLowerCase().includes(q) ||
        r.fromCampus.toLowerCase().includes(q) ||
        r.toCampus.toLowerCase().includes(q) ||
        r.createdBy.toLowerCase().includes(q),
    );
  }, [data.transferSummaryRows, tableSearch]);

  const totalPages = Math.max(1, Math.ceil(searchedRows.length / pageSize));
  const pagedRows = searchedRows.slice(
    page * pageSize,
    page * pageSize + pageSize,
  );

  const isEmpty = data.kpis.totalTransfers === 0;
  const peakTransferMonth = [...data.monthlyTransfers].sort(
    (a, b) => b.totalTransfers - a.totalTransfers,
  )[0];
  const topNetGainCampus = [...data.byCampus].sort(
    (a, b) => b.netFlow - a.netFlow,
  )[0];
  const topNetLossCampus = [...data.byCampus].sort(
    (a, b) => a.netFlow - b.netFlow,
  )[0];
  const topBranch = [...data.byBranch].sort(
    (a, b) => b.studentsIn + b.studentsOut - (a.studentsIn + a.studentsOut),
  )[0];
  const topRegion = [...data.byRegion].sort(
    (a, b) => b.studentsIn + b.studentsOut - (a.studentsIn + a.studentsOut),
  )[0];
  const topProvince = [...data.byProvince].sort(
    (a, b) => b.studentsIn + b.studentsOut - (a.studentsIn + a.studentsOut),
  )[0];

  const pk = data.prevKpis;
  const lastMo = data.monthlyTransfers[data.monthlyTransfers.length - 1] ?? null;
  const prevMo = data.monthlyTransfers[data.monthlyTransfers.length - 2] ?? null;
  const moFallbackLabel =
    lastMo && prevMo ? `${lastMo.month} vs ${prevMo.month}` : "vs prior period";

  const totalTransfersComp = buildKpiComparison({
    current: pk
      ? (pk.currentTotal ?? data.kpis.totalTransfers)
      : (lastMo?.totalTransfers ?? null),
    previous: pk ? pk.totalTransfers : (prevMo?.totalTransfers ?? null),
    polarity: "neutral",
    periodLabel: pk?.label ?? moFallbackLabel,
  });
  const studentsInComp = buildKpiComparison({
    current: pk?.currentIn ?? data.kpis.studentsIn,
    previous: pk ? pk.studentsIn : data.kpis.studentsOut,
    polarity: "up",
    periodLabel: pk?.label ?? "vs Students OUT",
  });
  const studentsOutComp = buildKpiComparison({
    current: pk?.currentOut ?? data.kpis.studentsOut,
    previous: pk ? pk.studentsOut : data.kpis.studentsIn,
    polarity: "down",
    periodLabel: pk?.label ?? "vs Students IN",
  });
  const netFlowComp = buildKpiComparison({
    current: pk?.currentNet ?? data.kpis.netFlow,
    previous: pk ? pk.netFlow : null,
    polarity: "up",
    periodLabel: pk?.label ?? "vs prior period",
  });

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          Student Dashboards / <b>NSE Std Transfer In & Out Dashboard</b>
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
            Student Mobility · Inter-Branch & Campus Transfers
          </div>
          <h1>NSE Std Transfer In & Out Dashboard</h1>
          <p className="hero-lead">
            {isEmpty ? (
              <>
                No data available for the selected criteria. Reset or adjust
                date and geographic filters below to inspect sample data
                student transfer records.
              </>
            ) : (
              <>
                Tracking <b>{fmt(data.kpis.totalTransfers)}</b> total student
                movements (<b>{fmt(data.kpis.studentsIn)} Students IN</b> vs.{" "}
                <b>{fmt(data.kpis.studentsOut)} Students OUT</b>, Net Flow{" "}
                <b>
                  {data.kpis.netFlow >= 0
                    ? `+${fmt(data.kpis.netFlow)}`
                    : fmt(data.kpis.netFlow)}
                </b>
                ) across brands, regions, provinces, cities, and campuses.
              </>
            )}
          </p>
          <div className="hero-tags">
            <span className="hero-tag">
              <ArrowLeftRight size={15} /> Total Transfers{" "}
              <b>{fmt(data.kpis.totalTransfers)}</b>
            </span>
            <span className="hero-tag">
              <UserCheck size={15} /> Students IN{" "}
              <b>{fmt(data.kpis.studentsIn)}</b>
            </span>
            <span className="hero-tag warn">
              <UserMinus size={15} /> Students OUT{" "}
              <b>{fmt(data.kpis.studentsOut)}</b>
            </span>
          </div>
        </div>

        <div className="hero-points">
          <div className="hero-point">
            <ArrowLeftRight size={18} />
            <div>
              <b>
                Peak Transfer Month:{" "}
                {peakTransferMonth ? peakTransferMonth.month : "—"}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {peakTransferMonth
                  ? `${fmt(peakTransferMonth.totalTransfers)} student transfer movements recorded in peak month.`
                  : "No data available for the selected criteria."}
              </div>
            </div>
          </div>
          <div className="hero-point">
            <UserCheck size={18} />
            <div>
              <b>
                Top Net Receiving Campus:{" "}
                {topNetGainCampus ? topNetGainCampus.campus : "—"}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                {topNetGainCampus
                  ? `${fmt(topNetGainCampus.studentsIn)} Students IN vs. ${fmt(topNetGainCampus.studentsOut)} OUT (${topNetGainCampus.netFlow >= 0 ? `+${fmt(topNetGainCampus.netFlow)}` : fmt(topNetGainCampus.netFlow)} net flow).`
                  : "No data available for the selected criteria."}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 2-MINUTE EXECUTIVE BRIEF ---------- */}
      <ExecutiveBrief
        title="Student Mobility Executive Brief — 2-Minute Summary"
        subtitle={`Live inter-campus transfer flow from sample data (${data.meta.dateRange.startDate || "Start"} → ${data.meta.dateRange.endDate || "End"})`}
        items={
          isEmpty
            ? [
              {
                tone: "amber",
                badge: "0 Matching Transfers",
                text: (
                  <>
                    <b>No data available for the selected criteria:</b> Clear
                    active region, province, city, or campus filters to inspect
                    live transfer records.
                  </>
                ),
              },
            ]
            : [
              {
                tone: "green",
                badge: topNetGainCampus
                  ? `+${fmt(Math.max(0, topNetGainCampus.netFlow))} Net IN`
                  : "Inflow Leader",
                text: (
                  <>
                    <b>Top Receiving Campus:</b>{" "}
                    <b>{topNetGainCampus?.campus ?? "N/A"}</b> leads net student
                    inflows with{" "}
                    <b>{fmt(topNetGainCampus?.studentsIn ?? 0)}</b> Students
                    IN against{" "}
                    <b>{fmt(topNetGainCampus?.studentsOut ?? 0)}</b> OUT.
                  </>
                ),
              },
              {
                tone: "blue",
                badge: `${fmt(data.kpis.totalTransfers)} Movements`,
                text: (
                  <>
                    <b>Network Mobility Standing:</b>{" "}
                    <b>{fmt(data.kpis.studentsIn)}</b> Students IN and{" "}
                    <b>{fmt(data.kpis.studentsOut)}</b> Students OUT across{" "}
                    <b>{fmt(data.byCampus.length)}</b> campuses (Net Flow:{" "}
                    <b>
                      {data.kpis.netFlow >= 0
                        ? `+${fmt(data.kpis.netFlow)}`
                        : fmt(data.kpis.netFlow)}
                    </b>
                    ).
                  </>
                ),
              },
              {
                tone:
                  (topNetLossCampus?.netFlow ?? 0) < 0 ? "red" : "amber",
                badge: topNetLossCampus
                  ? `${fmt(topNetLossCampus.netFlow)} Net Flow`
                  : "Outflow Watchlist",
                text: (
                  <>
                    <b>Outflow Watchlist:</b>{" "}
                    {topNetLossCampus ? (
                      <>
                        <b>{topNetLossCampus.campus}</b> recorded the highest
                        net outflow (<b>{fmt(topNetLossCampus.studentsOut)}</b>{" "}
                        OUT vs. <b>{fmt(topNetLossCampus.studentsIn)}</b> IN)
                        — review campus transfer exit drivers.
                      </>
                    ) : (
                      <>Monitor inter-campus transfer outflow patterns.</>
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
          // complete months only: a date range that starts mid-month or ends in the running month has
          // part-months at its edges (4 transfers in 2 days read as "-100%")
          points: (() => {
            const months = data.monthlyTransfers.map((m) => ({ label: m.month, value: m.totalTransfers }));
            const startsMidMonth = Boolean(filters.startDate) && !filters.startDate!.endsWith("-01");
            const inRange = completeMonths(startsMidMonth ? months.slice(1) : months);
            const anyPlace = filters.region || filters.province || filters.city || filters.campus;
            return inRange.length >= 2 || anyPlace ? inRange : completeMonths(fallbackForecastSeries);
          })(),
          // Transfers peak every Aug; with less than 13 months there is no same month last year to compare with,
          // and a straight line through the peak is meaningless (132 in Nov read as "381 next month").
          unavailableReason:
            fallbackForecastSeries.length < 13
              ? "No forecast yet: transfers peak in August each year and sample data has less than one full year of them, so there is no same month last year to project from."
              : undefined,
          neutral: true, // a transfer is IN for one campus and OUT for another: more or fewer is not good or bad
          metricName: "Monthly Student Transfers",
          unitType: "count",
          higherIsBetter: true,
          nextPeriodLabel: "Next Month",
        })}
      />

      {/* ---------- NEXT STEPS ---------- */}
      <NextStepsBrief
        title="Transfer In/Out Next Steps"
        subtitle="Priority net-outflow campus reviews, retention checks & peak transfer planning"
        items={(() => {
          if (isEmpty) return [];
          const items: NextStepItem[] = [];
          if (topNetLossCampus) {
            items.push({
              priority: topNetLossCampus.netFlow < 0 ? "High" : "Medium",
              action: `Investigate net student outflow at ${topNetLossCampus.campus}`,
              detail: `Highest net transfer loss in the selected view (${fmt(topNetLossCampus.studentsOut)} OUT vs ${fmt(topNetLossCampus.studentsIn)} IN; net ${fmt(topNetLossCampus.netFlow)}).`,
              metricTag: `${fmt(topNetLossCampus.netFlow)} net`,
            });
          }
          if (peakTransferMonth) {
            items.push({
              priority: "Medium",
              action: `Prepare transfer-processing capacity ahead of ${peakTransferMonth.month} peaks`,
              detail: `Peak movement month recorded ${fmt(peakTransferMonth.totalTransfers)} total transfers across the selected scope.`,
              metricTag: `${fmt(peakTransferMonth.totalTransfers)} moves`,
            });
          }
          items.push({
            priority: "Watch",
            action: `Balance inter-campus seat capacity (${fmt(data.kpis.studentsIn)} IN vs ${fmt(data.kpis.studentsOut)} OUT)`,
            detail: `Net network transfer balance is ${data.kpis.netFlow >= 0 ? `+${fmt(data.kpis.netFlow)}` : fmt(data.kpis.netFlow)} across ${fmt(data.kpis.totalTransfers)} total movements.`,
            metricTag: `${fmt(data.kpis.totalTransfers)} total`,
          });
          return items;
        })()}
        methodologyTip="Flags the campus with the steepest net student outflow, the peak transfer month for staffing readiness, and overall IN/OUT seat balance."
      />

      {/* ---------- 1. TOP CONTROLS: DATE RANGE + QUICK FILTER DROPDOWNS ---------- */}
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
            aria-label="Updating transfer filters"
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
            <Filter size={16} /> Date Range & Geographic Filters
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
            gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
            gap: 10,
          }}
        >
          <input
            type="date"
            className="select date-input"
            aria-label="Start Date"
            value={filters.startDate ?? ""}
            max={filters.endDate || undefined}
            onChange={(e) => updateField("startDate", e.target.value)}
          />

          <input
            type="date"
            className="select date-input"
            aria-label="End Date"
            value={filters.endDate ?? ""}
            min={filters.startDate || undefined}
            onChange={(e) => updateField("endDate", e.target.value)}
          />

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
        </div>
      </div>

      {/* ---------- 4 KPI SCORECARDS ---------- */}
      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="Total Transfers"
          value={data.kpis.totalTransfers}
          icon="chart"
          variant="featured"
          hint="Combined Students IN + OUT"
          comparison={totalTransfersComp}
        />
        <KpiCard
          index={1}
          label="Students IN"
          value={data.kpis.studentsIn}
          icon="student"
          variant="gold"
          hint="Transferred into destination campus"
          comparison={studentsInComp}
        />
        <KpiCard
          index={2}
          label="Students OUT"
          value={data.kpis.studentsOut}
          icon="users"
          hint="Transferred out of origin campus"
          comparison={studentsOutComp}
        />
        <KpiCard
          index={3}
          label="Net Flow"
          value={data.kpis.netFlow}
          icon="calculator"
          hint="Students IN minus Students OUT"
          comparison={netFlowComp}
        />
      </div>

      {/* ---------- 2. FULL-WIDTH LINE CHART: MONTHLY TRANSFERS ---------- */}
      {isEmpty ? (
        <div style={{ marginTop: 14 }}>
          <NoDataState message="No data available" />
        </div>
      ) : (
        <>
          <StorySection
            step={1}
            title="Monthly Transfers"
            question="How do Total Transfers trend across the academic calendar (Jan 2026 – Nov 2026)?"
            decision="Allocate admissions & transfer processing staff ahead of the August–September surge."
          >
            <Card
              title={
                peakTransferMonth
                  ? `Monthly Transfers Peaked in ${peakTransferMonth.month} (${fmt(peakTransferMonth.totalTransfers)} Movements)`
                  : "Monthly Transfers (Jan 2026 – Nov 2026)"
              }
              sub="Total Transfers per month across NSE network"
              decision="Pre-clear inter-campus transfer documentation before peak academic transition months."
            >
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <LineChart
                    data={data.monthlyTransfers}
                    margin={{ top: 20, right: 24, left: 0, bottom: 4 }}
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
                              <span>Total Transfers</span>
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
                      dataKey="totalTransfers"
                      name="Total Transfers"
                      stroke={CHART[0]}
                      strokeWidth={3}
                      dot={{ r: 4.5, fill: "#fff", stroke: CHART[0], strokeWidth: 2.5 }}
                      activeDot={{ r: 7, fill: CHART[1], stroke: "#fff", strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </StorySection>

          {/* ---------- 3. BALANCED 2-COLUMN GRIDS: BRANCH, REGION, CAMPUS ---------- */}
          <StorySection
            step={2}
            title="Transfers by Brand, Region & Campus"
            question="Which brands, regions, and individual campuses gain or lose students via transfers?"
            decision="Expand classroom section capacity at net-inflow campuses and audit exit drivers at net-outflow campuses."
          >
            <div className="grid-2-even">
              {/* Col 1: Transfers By Branch */}
              <Card
                title={
                  topBranch
                    ? `${topBranch.name} Leads Brand Mobility (${fmt(topBranch.studentsIn)} IN vs ${fmt(topBranch.studentsOut)} OUT)`
                    : "Transfers By Branch"
                }
                sub="Students IN vs. Students OUT by Brand"
                decision={
                  topBranch
                    ? `Monitor cross-brand student movement in ${topBranch.name} to keep net retention positive.`
                    : "Monitor cross-brand student movement."
                }
              >
                <div
                  style={{
                    width: "100%",
                    minWidth: 0,
                    height: Math.max(175, data.byBranch.length * 42 + 26),
                  }}
                >
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={160}>
                    <BarChart
                      data={data.byBranch}
                      layout="vertical"
                      margin={{ top: 6, right: 36, left: 4, bottom: 4 }}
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
                        width={82}
                        interval={0}
                        tickLine={false}
                        axisLine={false}
                        tick={
                          <MultiLineYAxisTick
                            maxCharsPerLine={12}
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
                              <div className="tip-title">Brand: {label}</div>
                              {payload.map((p) => (
                                <div key={p.name} className="tip-row">
                                  <span>{p.name}</span>
                                  <b className="num">
                                    {Number(p.value ?? 0).toLocaleString("en-US")}
                                  </b>
                                </div>
                              ))}
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="studentsIn"
                        name="Students IN"
                        fill={CHART[0]}
                        radius={[0, 5, 5, 0]}
                        barSize={11}
                      >
                        <LabelList
                          dataKey="studentsIn"
                          position="right"
                          formatter={(v: unknown) => fmt(Number(v ?? 0))}
                          style={{
                            fill: INK.soft,
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        />
                      </Bar>
                      <Bar
                        dataKey="studentsOut"
                        name="Students OUT"
                        fill={CHART[1]}
                        radius={[0, 5, 5, 0]}
                        barSize={11}
                      >
                        <LabelList
                          dataKey="studentsOut"
                          position="right"
                          formatter={(v: unknown) => fmt(Number(v ?? 0))}
                          style={{
                            fill: INK.muted,
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="legend" style={{ justifyContent: "center" }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    Students IN
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[1] }} />
                    Students OUT
                  </span>
                </div>
              </Card>

              {/* Col 2: Transfers By Region */}
              <Card
                title={
                  topRegion
                    ? `Region ${topRegion.name} Drives Highest Mobility (${fmt(topRegion.studentsIn)} IN vs ${fmt(topRegion.studentsOut)} OUT)`
                    : "Transfers By Region"
                }
                sub="Students IN vs. Students OUT across NR, CR, SR"
                decision={
                  topRegion
                    ? `Coordinate inter-regional transfer handoffs in ${topRegion.name} so relocating families stay within NSE.`
                    : "Coordinate inter-regional transfer handoffs."
                }
              >
                <div
                  style={{
                    width: "100%",
                    minWidth: 0,
                    height: Math.max(175, data.byRegion.length * 46 + 26),
                  }}
                >
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={160}>
                    <BarChart
                      data={data.byRegion}
                      layout="vertical"
                      margin={{ top: 6, right: 36, left: 4, bottom: 4 }}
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
                        fontSize={12}
                        width={54}
                        interval={0}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (!active || !payload?.length) return null;
                          return (
                            <div className="tip">
                              <div className="tip-title">Region {label}</div>
                              {payload.map((p) => (
                                <div key={p.name} className="tip-row">
                                  <span>{p.name}</span>
                                  <b className="num">
                                    {Number(p.value ?? 0).toLocaleString("en-US")}
                                  </b>
                                </div>
                              ))}
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="studentsIn"
                        name="Students IN"
                        fill={CHART[0]}
                        radius={[0, 6, 6, 0]}
                        barSize={14}
                      >
                        <LabelList
                          dataKey="studentsIn"
                          position="right"
                          formatter={(v: unknown) => fmt(Number(v ?? 0))}
                          style={{
                            fill: INK.soft,
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        />
                      </Bar>
                      <Bar
                        dataKey="studentsOut"
                        name="Students OUT"
                        fill={CHART[1]}
                        radius={[0, 6, 6, 0]}
                        barSize={14}
                      >
                        <LabelList
                          dataKey="studentsOut"
                          position="right"
                          formatter={(v: unknown) => fmt(Number(v ?? 0))}
                          style={{
                            fill: INK.muted,
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="legend" style={{ justifyContent: "center" }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    Students IN
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[1] }} />
                    Students OUT
                  </span>
                </div>
              </Card>
            </div>

            {/* Row 2 of Step 2: Transfers By Campus & Transfers By Province side-by-side at full 50% width */}
            <div className="grid-2-even" style={{ marginTop: 14 }}>
              <Card
                title={
                  topNetGainCampus
                    ? `${topNetGainCampus.campus} Leads Net Inflow (${topNetGainCampus.netFlow >= 0 ? `+${topNetGainCampus.netFlow}` : topNetGainCampus.netFlow} Net)`
                    : "Transfers By Campus"
                }
                sub="Campus-wise Students IN, Students OUT & Net Flow"
                decision={
                  topNetLossCampus && topNetLossCampus.netFlow < 0
                    ? `Review transfer-out reasons at ${topNetLossCampus.campus} (${topNetLossCampus.netFlow} net flow).`
                    : "Review transfer-out reasons at net-outflow campuses."
                }
              >
                <div
                  className={
                    data.byCampus.length > 12
                      ? "table-wrap mobile-cards desktop-scroll"
                      : "table-wrap mobile-cards"
                  }
                >
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Campus</th>
                        <th className="r">IN</th>
                        <th className="r">OUT</th>
                        <th className="r">Net Flow</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.byCampus.map((row) => (
                        <tr key={row.campus}>
                          <td className="mobile-primary" data-label="Campus">
                            <b>{row.campus}</b>
                            <div
                              style={{
                                display: "flex",
                                gap: 4,
                                marginTop: 4,
                                height: 5,
                              }}
                            >
                              <span
                                style={{
                                  width: `${(row.studentsIn / maxCampusIn) * 100}%`,
                                  background: "var(--c1)",
                                  borderRadius: 99,
                                }}
                              />
                              <span
                                style={{
                                  width: `${(row.studentsOut / maxCampusIn) * 100}%`,
                                  background: "var(--c2)",
                                  borderRadius: 99,
                                }}
                              />
                            </div>
                          </td>
                          <td className="r num" style={{ color: "var(--good)" }} data-label="IN">
                            <b>{fmt(row.studentsIn)}</b>
                          </td>
                          <td className="r num" style={{ color: "var(--warn)" }} data-label="OUT">
                            {fmt(row.studentsOut)}
                          </td>
                          <td className="r num" data-label="Net Flow">
                            <span
                              className={`pill ${row.netFlow > 0 ? "good" : row.netFlow < 0 ? "bad" : "warn"}`}
                            >
                              {row.netFlow > 0 ? `+${row.netFlow}` : row.netFlow}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Transfers By Province paired next to Transfers By Campus */}
              <Card
                className="transfer-province-card"
                title={
                  topProvince
                    ? `${topProvince.name} Dominates Provincial Transfers (${fmt(topProvince.studentsIn)} IN vs ${fmt(topProvince.studentsOut)} OUT)`
                    : "Transfers By Province"
                }
                sub="Grouped horizontal bar comparison by Province"
                decision="Ensure receiving campuses in high-volume provinces confirm seat placement within 48 hours."
              >
                <div className="transfer-province-stage">
                  <div className="transfer-province-inner">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                      <BarChart
                        data={data.byProvince}
                        layout="vertical"
                        margin={{ top: 10, right: 44, left: 4, bottom: 8 }}
                        barGap={5}
                        barCategoryGap="24%"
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
                          domain={[0, (dataMax: number) => Math.max(1, Math.ceil((Number(dataMax) || 0) * 1.15))]}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          stroke={INK.soft}
                          width={96}
                          interval={0}
                          tickLine={false}
                          axisLine={false}
                          tick={
                            <MultiLineYAxisTick
                              maxCharsPerLine={14}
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
                                {payload.map((p) => (
                                  <div key={p.name} className="tip-row">
                                    <span>{p.name}</span>
                                    <b className="num">
                                      {Number(p.value ?? 0).toLocaleString("en-US")}
                                    </b>
                                  </div>
                                ))}
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="studentsIn"
                          name="Students IN"
                          fill={CHART[0]}
                          radius={[0, 6, 6, 0]}
                          barSize={17}
                        >
                          <LabelList
                            dataKey="studentsIn"
                            position="right"
                            formatter={(v: unknown) => fmt(Number(v ?? 0))}
                            style={{
                              fill: INK.soft,
                              fontSize: 12,
                              fontWeight: 800,
                            }}
                          />
                        </Bar>
                        <Bar
                          dataKey="studentsOut"
                          name="Students OUT"
                          fill={CHART[1]}
                          radius={[0, 6, 6, 0]}
                          barSize={17}
                        >
                          <LabelList
                            dataKey="studentsOut"
                            position="right"
                            formatter={(v: unknown) => fmt(Number(v ?? 0))}
                            style={{
                              fill: INK.muted,
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="legend" style={{ justifyContent: "center", marginTop: "auto", paddingTop: 10 }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    Students IN
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[1] }} />
                    Students OUT
                  </span>
                </div>
              </Card>
            </div>
          </StorySection>

          {/* ---------- 4. ROW 2 (2-COLUMN WIDE TABLES): CITY & PIVOT DRILL-DOWN ---------- */}
          <StorySection
            step={3}
            title="Geographic Breakdown: City & Drill-Down Hierarchy"
            question="How are transfers distributed across cities and campus hierarchies?"
          >
            <div className="grid-2-even">
              {/* Col 1: Transfers By City */}
              <Card
                title="Transfers By City"
                sub="City-level Students IN and Students OUT with inline bars"
              >
                <div
                  className={
                    data.byCity.length > 12
                      ? "table-wrap desktop-scroll"
                      : "table-wrap"
                  }
                >
                  <table className="table">
                    <thead>
                      <tr>
                        <th>City</th>
                        <th className="r">Students IN</th>
                        <th className="r">Students OUT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.byCity.map((row) => (
                        <tr key={row.city}>
                          <td>
                            <b>{row.city}</b>
                            <div
                              style={{
                                height: 5,
                                background: "var(--surface-2)",
                                borderRadius: 99,
                                marginTop: 4,
                                overflow: "hidden",
                              }}
                            >
                              <span
                                style={{
                                  display: "block",
                                  height: "100%",
                                  width: `${(row.studentsIn / maxCityIn) * 100}%`,
                                  background: "var(--c1)",
                                }}
                              />
                            </div>
                          </td>
                          <td className="r num" style={{ color: "var(--good)" }}>
                            <b>{fmt(row.studentsIn)}</b>
                          </td>
                          <td className="r num">{fmt(row.studentsOut)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Col 2: Transfers By Province, City & Campus Drill-Down Pivot Table */}
              <Card
                title="Transfers By Province, City & Campus"
                sub="Click any Province or City to expand/collapse campuses"
              >
                <div
                  className={
                    data.pivotHierarchy.provinces.length > 4
                      ? "table-wrap mobile-cards desktop-scroll"
                      : "table-wrap mobile-cards"
                  }
                >
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Province / City / Campus</th>
                        <th className="r">IN</th>
                        <th className="r">OUT</th>
                        <th className="r">Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.pivotHierarchy.provinces.map((p) => {
                        const pOpen = Boolean(expandedProvinces[p.province]);
                        return (
                          <Fragment key={p.province}>
                            <tr
                              style={{
                                background: "var(--surface-2)",
                                cursor: "pointer",
                              }}
                              onClick={() =>
                                setExpandedProvinces((prev) => ({
                                  ...prev,
                                  [p.province]: !pOpen,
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
                                  {pOpen ? (
                                    <ChevronDown size={14} />
                                  ) : (
                                    <ChevronRight size={14} />
                                  )}
                                  {p.province}
                                </span>
                              </td>
                              <td className="r num" data-label="IN">
                                <b>{fmt(p.studentsIn)}</b>
                              </td>
                              <td className="r num" data-label="OUT">
                                <b>{fmt(p.studentsOut)}</b>
                              </td>
                              <td className="r num" data-label="Net">
                                <b>{p.netFlow > 0 ? `+${p.netFlow}` : p.netFlow}</b>
                              </td>
                            </tr>

                            {pOpen &&
                              p.cities.map((ct) => {
                                const cOpen = Boolean(expandedCities[ct.city]);
                                return (
                                  <Fragment key={`${p.province}-${ct.city}`}>
                                    <tr
                                      style={{ cursor: "pointer" }}
                                      onClick={() =>
                                        setExpandedCities((prev) => ({
                                          ...prev,
                                          [ct.city]: !cOpen,
                                        }))
                                      }
                                    >
                                      <td className="mobile-primary" data-label="City" style={{ paddingLeft: 24 }}>
                                        <span
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: 5,
                                            fontWeight: 700,
                                          }}
                                        >
                                          {cOpen ? (
                                            <ChevronDown size={13} />
                                          ) : (
                                            <ChevronRight size={13} />
                                          )}
                                          {ct.city}
                                        </span>
                                      </td>
                                      <td className="r num" data-label="IN">{fmt(ct.studentsIn)}</td>
                                      <td className="r num" data-label="OUT">
                                        {fmt(ct.studentsOut)}
                                      </td>
                                      <td className="r num" data-label="Net">
                                        {ct.netFlow > 0
                                          ? `+${ct.netFlow}`
                                          : ct.netFlow}
                                      </td>
                                    </tr>
                                    {cOpen &&
                                      ct.campuses.map((ca) => (
                                        <tr
                                          key={ca.campus}
                                          style={{ fontSize: 12 }}
                                        >
                                          <td
                                            className="mobile-primary"
                                            data-label="Campus"
                                            style={{
                                              paddingLeft: 42,
                                              color: "var(--ink-3)",
                                            }}
                                          >
                                            {ca.campus}
                                          </td>
                                          <td className="r num" data-label="IN">{ca.studentsIn}</td>
                                          <td className="r num" data-label="OUT">
                                            {ca.studentsOut}
                                          </td>
                                          <td className="r num" data-label="Net">
                                            {ca.netFlow > 0
                                              ? `+${ca.netFlow}`
                                              : ca.netFlow}
                                          </td>
                                        </tr>
                                      ))}
                                  </Fragment>
                                );
                              })}
                          </Fragment>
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
                        <td className="mobile-primary" data-label="Summary">
                          <b>Grand total</b>
                        </td>
                        <td className="r num" data-label="IN">
                          <b>{fmt(data.pivotHierarchy.grandTotal.studentsIn)}</b>
                        </td>
                        <td className="r num" data-label="OUT">
                          <b>{fmt(data.pivotHierarchy.grandTotal.studentsOut)}</b>
                        </td>
                        <td className="r num" data-label="Net">
                          <b>{data.pivotHierarchy.grandTotal.netFlow}</b>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Card>
            </div>
          </StorySection>

          {/* ---------- 5. FULL-WIDTH BOTTOM TABLE: STUDENT TRANSFER SUMMARY TABLE ---------- */}
          <StorySection
            step={4}
            title="Student Transfer Summary Table"
            question="Record-level student transfer audit log"
          >
            <Card
              className="student-summary-card"
              title="Student Transfer Summary Table"
              sub={`Showing ${searchedRows.length} student transfer records`}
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
                    placeholder="Search Student ID, name, campus, admission no..."
                    aria-label="Search student transfer table"
                    className="student-summary-search-input"
                  />
                </div>
              }
            >
              <div className="table-wrap wide-table mobile-cards">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Student ID</th>
                      <th>Full Name</th>
                      <th>Old Adm #</th>
                      <th>New Adm #</th>
                      <th>From Campus</th>
                      <th>To Campus</th>
                      <th>Created On</th>
                      <th>Created By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRows.map((row, idx) => (
                      <tr key={`${row.studentId}-${row.oldAdmissionNo}-${row.newAdmissionNo}-${idx}`}>
                        <td className="num" data-label="Student ID">
                          <b>{row.studentId}</b>
                        </td>
                        <td className="mobile-primary" data-label="Full Name">
                          <b>{row.fullName}</b>
                        </td>
                        <td className="num" data-label="Old Adm No.">{row.oldAdmissionNo}</td>
                        <td className="num" data-label="New Adm No.">{row.newAdmissionNo}</td>
                        <td data-label="From Campus">{row.fromCampus}</td>
                        <td style={{ color: "var(--good)", fontWeight: 700 }} data-label="To Campus">
                          {row.toCampus}
                        </td>
                        <td data-label="Created On">{row.createdOn}</td>
                        <td data-label="Created By">{row.createdBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pager">
                <span style={{ marginRight: "auto" }}>
                  Showing {searchedRows.length === 0 ? 0 : page * pageSize + 1}–
                  {Math.min((page + 1) * pageSize, searchedRows.length)} of{" "}
                  {fmt(searchedRows.length)} transfer records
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
        Intelligence · {data.meta.refreshRule.toLowerCase()} · Live Data •
        sample data
      </p>
    </>
  );
}

