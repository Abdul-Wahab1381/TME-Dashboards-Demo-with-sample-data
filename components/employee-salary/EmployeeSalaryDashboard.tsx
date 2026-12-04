"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { DataNotes } from "@/components/ui/DataNotice";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  Building2,
  Clock,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { Donut } from "@/components/charts/Charts";
import BarList from "@/components/ui/BarList";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import KpiCard from "@/components/ui/KpiCard";
import StorySection, { Card, Insight } from "@/components/ui/StorySection";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { authFetch } from "@/lib/auth-fetch";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import { computeSeriesForecast, type ForecastPoint } from "@/lib/forecast";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { replaceUrlParams } from "@/lib/url-filters";
import type {
  EmployeeSalaryDashboardData,
  EmployeeSalaryFilterParams,
  EmployeeType,
} from "@/lib/data/employee-salary/types";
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

export default function EmployeeSalaryDashboard({
  initialData,
  initialFilters,
  defaultPayMonth = "",
  fallbackForecastSeries = [],
}: {
  initialData: EmployeeSalaryDashboardData;
  initialFilters?: EmployeeSalaryFilterParams;
  defaultPayMonth?: string;
  fallbackForecastSeries?: ForecastPoint[];
}) {
  const [filters, setFilters] = useState<EmployeeSalaryFilterParams>(
    () => initialFilters ?? (defaultPayMonth ? { payMonth: defaultPayMonth } : {}),
  );
  const [data, setData] = useState<EmployeeSalaryDashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(
    initialData.meta.error ?? null,
  );
  const [tableSearch, setTableSearch] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  function syncUrl(next: EmployeeSalaryFilterParams) {
    const payMonthParam =
      next.payMonth === defaultPayMonth
        ? undefined
        : next.payMonth
          ? next.payMonth
          : defaultPayMonth
            ? "all"
            : undefined;
    replaceUrlParams({
      payMonth: payMonthParam,
      department: next.department,
      campusName: next.campusName,
      regionCode: next.regionCode,
      employeeType: next.employeeType,
      employeeName: next.employeeName,
    });
  }

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function fetchFilteredSalaryData(next: EmployeeSalaryFilterParams) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setLoading(true);
    setFetchError(null);
    try {
      const qs = new URLSearchParams();
      if (next.department) qs.set("department", next.department);
      if (next.campusName) qs.set("campusName", next.campusName);
      if (next.regionCode) qs.set("regionCode", next.regionCode);
      if (next.employeeType) qs.set("employeeType", next.employeeType);
      if (next.employeeName) qs.set("employeeName", next.employeeName);
      if (next.payMonth) qs.set("payMonth", next.payMonth);

      const res = await authFetch(
        `/api/dashboards/employee-salary?${qs.toString()}`,
        { cache: "no-store", signal: controller.signal },
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = (await res.json()) as EmployeeSalaryDashboardData;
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

  async function updateFilter<K extends keyof EmployeeSalaryFilterParams>(
    key: K,
    value: EmployeeSalaryFilterParams[K],
  ) {
    const next: EmployeeSalaryFilterParams = {
      ...filters,
      [key]: value || undefined,
    };
    setFilters(next);
    setPage(0);
    syncUrl(next);
    await fetchFilteredSalaryData(next);
  }

  async function resetAllFilters() {
    const defFilters: EmployeeSalaryFilterParams = defaultPayMonth
      ? { payMonth: defaultPayMonth }
      : {};
    setFilters(defFilters);
    setTableSearch("");
    setPage(0);
    replaceUrlParams({});
    await fetchFilteredSalaryData(defFilters);
  }

  const anyFilterActive =
    Boolean(filters.department) ||
    Boolean(filters.campusName) ||
    Boolean(filters.regionCode) ||
    Boolean(filters.employeeType) ||
    Boolean(filters.employeeName) ||
    (filters.payMonth ?? "") !== defaultPayMonth;
  const payMonthsList = data.filterOptions.payMonths;
  const latestPayMonth = payMonthsList[payMonthsList.length - 1] ?? "";
  const prevPayMonth = payMonthsList[payMonthsList.length - 2] ?? "";

  const searchedEmployees = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return data.employeeDetailRows;
    return data.employeeDetailRows.filter(
      (r) =>
        r.employeeId.toLowerCase().includes(q) ||
        r.employeeName.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.designation.toLowerCase().includes(q) ||
        r.campusName.toLowerCase().includes(q),
    );
  }, [data.employeeDetailRows, tableSearch]);

  const totalPages = Math.max(
    1,
    Math.ceil(searchedEmployees.length / pageSize),
  );
  const pagedEmployees = searchedEmployees.slice(
    page * pageSize,
    page * pageSize + pageSize,
  );

  const k = data.kpis;
  const isEmpty = data.employeeDetailRows.length === 0;
  const deductionRatePct =
    k.totalGrossSalary > 0
      ? Number(((k.totalDeduction / k.totalGrossSalary) * 100).toFixed(1))
      : 0;
  const topCostCampus = data.campusBreakdown[0];
  const topCostDept = data.departmentBreakdown[0];
  const topDesignation = data.designationBreakdown[0];
  const topEmpType = data.employeeTypeBreakdown[0];

  const pk = data.prevKpis;
  const lastGrossMo = data.grossVsNetTrend[data.grossVsNetTrend.length - 1] ?? null;
  const prevGrossMo = data.grossVsNetTrend[data.grossVsNetTrend.length - 2] ?? null;
  const lastDedMo = data.deductionsTrend[data.deductionsTrend.length - 1] ?? null;
  const prevDedMo = data.deductionsTrend[data.deductionsTrend.length - 2] ?? null;
  const fallbackMoLabel =
    lastGrossMo && prevGrossMo
      ? `${lastGrossMo.payMonth} vs ${prevGrossMo.payMonth}`
      : "vs prev month";

  const grossComp = buildKpiComparison({
    current: pk
      ? (pk.currentGross ?? k.totalGrossSalary)
      : (lastGrossMo?.TotalGrossSalary ?? null),
    previous: pk ? pk.totalGrossSalary : (prevGrossMo?.TotalGrossSalary ?? null),
    polarity: "neutral",
    periodLabel: pk?.label ?? fallbackMoLabel,
  });
  const deductionComp = buildKpiComparison({
    current: pk
      ? (pk.currentDeduction ?? k.totalDeduction)
      : (lastDedMo?.TotalDeduction ?? null),
    previous: pk ? pk.totalDeduction : (prevDedMo?.TotalDeduction ?? null),
    polarity: "neutral",
    periodLabel: pk?.label ?? fallbackMoLabel,
  });
  const netComp = buildKpiComparison({
    current: pk
      ? (pk.currentNet ?? k.netSalary)
      : (lastGrossMo?.NetSalary ?? null),
    previous: pk ? pk.netSalary : (prevGrossMo?.NetSalary ?? null),
    polarity: "neutral",
    periodLabel: pk?.label ?? fallbackMoLabel,
  });
  const topCampusComp = buildKpiComparison({
    current: pk?.currentTopCampusAvg ?? k.highestAvgSalaryCampus.avgSalary,
    previous:
      pk?.topCampusAvgSalary ??
      data.campusBreakdown[1]?.avgSalaryPerEmployee ??
      null,
    polarity: "neutral",
    periodLabel: pk
      ? pk.label
      : data.campusBreakdown[1]
        ? `vs #2 (${data.campusBreakdown[1].name})`
        : "vs prev month",
  });
  const topDeptComp = buildKpiComparison({
    current: pk?.currentTopDeptAvg ?? k.highestAvgSalaryDepartment.avgSalary,
    previous:
      pk?.topDeptAvgSalary ??
      data.departmentBreakdown[1]?.avgSalaryPerEmployee ??
      null,
    polarity: "neutral",
    periodLabel: pk
      ? pk.label
      : data.departmentBreakdown[1]
        ? `vs #2 (${data.departmentBreakdown[1].name})`
        : "vs prev month",
  });

  return (
    <>
      {/* ---------- 1. HEADER METADATA ---------- */}
      <div className="topbar">
        <div className="crumbs">
          Employee Dashboards / <b>Employee Salary Dashboard</b>
        </div>
        <div className="topbar-right">
          <DataStatusBadge
            hasData={!isEmpty}
            projectId={data.meta.projectId}
          />
          <span className="badge">
            <Clock size={13} /> Updated Till Month: {data.meta.updatedTillMonth}{" "}
            · {data.meta.refreshRule}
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
            onClick={() => fetchFilteredSalaryData(filters)}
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
            Employee · Payroll & Compensation Analytics
          </div>
          <h1>Employee Salary Dashboard</h1>
          <p className="hero-lead">
            {isEmpty ? (
              <>
                No data available for the selected criteria. Reset or adjust
                payroll filters below to inspect sample data compensation
                records.
              </>
            ) : (
              <>
                Total gross payroll stands at{" "}
                <b>{formatPKR(k.totalGrossSalary)}</b> with{" "}
                <b>{formatPKR(k.totalDeduction)}</b> in statutory & benefit
                deductions, resulting in <b>{formatPKR(k.netSalary)}</b> net
                disbursement.
              </>
            )}
          </p>
          <div className="hero-tags">
            <span className="hero-tag">
              <Wallet size={15} /> Net Payroll{" "}
              <b>{formatPKR(k.netSalary)}</b>
            </span>
            <span className="hero-tag">
              <Building2 size={15} /> Top Avg Campus{" "}
              <b>{k.highestAvgSalaryCampus.campusName}</b>
            </span>
            <span className="hero-tag">
              <Award size={15} /> Top Avg Dept{" "}
              <b>{k.highestAvgSalaryDepartment.department}</b>
            </span>
          </div>
        </div>

        <div className="hero-points">
          <div className="hero-point">
            <Building2 size={18} />
            <div>
              <b>
                Highest Avg Salary Campus:{" "}
                {k.highestAvgSalaryCampus.campusName}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                Avg monthly gross:{" "}
                <b>PKR {fmt(k.highestAvgSalaryCampus.avgSalary)}</b> per
                employee.
              </div>
            </div>
          </div>
          <div className="hero-point">
            <Users size={18} />
            <div>
              <b>
                Highest Avg Salary Dept:{" "}
                {k.highestAvgSalaryDepartment.department}
              </b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                Avg monthly gross:{" "}
                <b>PKR {fmt(k.highestAvgSalaryDepartment.avgSalary)}</b> per
                employee.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 2-MINUTE EXECUTIVE BRIEF ---------- */}
      <ExecutiveBrief
        title="Employee Payroll Executive Brief — 2-Minute Summary"
        subtitle={`Live payroll disbursement & statutory deduction analysis up to ${data.meta.updatedTillMonth}`}
        items={
          isEmpty
            ? [
              {
                tone: "amber",
                badge: "0 Matching Staff",
                text: (
                  <>
                    <b>No data available for the selected criteria:</b> Clear
                    active department, campus, or pay-month filters to view
                    live payroll records.
                  </>
                ),
              },
            ]
            : [
              {
                tone: "green",
                badge: `${formatPKR(k.netSalary)} Net Pay`,
                text: (
                  <>
                    <b>Net Disbursement:</b> Disbursed{" "}
                    <b>{formatPKR(k.netSalary)}</b> net pay from{" "}
                    <b>{formatPKR(k.totalGrossSalary)}</b> gross payroll across{" "}
                    <b>{fmt(data.employeeDetailTotal ?? data.employeeDetailRows.length)}</b> employees.
                  </>
                ),
              },
              {
                tone: "blue",
                badge: `PKR ${fmt(k.highestAvgSalaryCampus.avgSalary)} Top Avg`,
                text: (
                  <>
                    <b>Compensation Standing:</b>{" "}
                    <b>{k.highestAvgSalaryCampus.campusName}</b> leads campus
                    average pay (
                    <b>PKR {fmt(k.highestAvgSalaryCampus.avgSalary)}</b>/staff)
                    and <b>{k.highestAvgSalaryDepartment.department}</b> leads
                    departments (
                    <b>PKR {fmt(k.highestAvgSalaryDepartment.avgSalary)}</b>
                    /staff).
                  </>
                ),
              },
              {
                tone: "amber",
                badge: `${deductionRatePct}% Deduction Share`,
                text: (
                  <>
                    <b>Cost Concentration & Deductions:</b> Statutory &
                    benefit deductions total{" "}
                    <b>{formatPKR(k.totalDeduction)}</b> ({deductionRatePct}%
                    of gross)
                    {topCostCampus
                      ? `; highest total payroll concentration is at ${topCostCampus.name} (${formatPKR(topCostCampus.totalGrossSalary)})`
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
            data.grossVsNetTrend.length >= 2
              ? data.grossVsNetTrend.map((m) => ({
                  label: m.payMonth,
                  value: m.TotalGrossSalary,
                }))
              : fallbackForecastSeries,
          metricName: "Monthly Gross Payroll Payout",
          unitType: "currency",
          higherIsBetter: false,
          neutral: true, // payroll grows with headcount and pay: growth alone is not a risk
          currencyPrefix: "PKR",
          nextPeriodLabel: "Next Pay Month",
        })}
      />

      {/* ---------- NEXT STEPS ---------- */}
      <NextStepsBrief
        title="Employee Salary Next Steps"
        subtitle={`Priority payroll concentration, deduction ratio & pay-variance audits (${filters.payMonth || "All Pay Months"})`}
        items={(() => {
          if (isEmpty) return [];
          const items: NextStepItem[] = [];
          if (topCostCampus) {
            items.push({
              priority: "High",
              action: `Audit payroll cost concentration at ${topCostCampus.name}`,
              detail: `Highest campus gross payroll at ${formatPKR(topCostCampus.totalGrossSalary)} out of ${formatPKR(k.totalGrossSalary)} total gross disbursement.`,
              metricTag: formatPKR(topCostCampus.totalGrossSalary),
            });
          }
          if (k.totalDeduction > 0) {
            items.push({
              priority: deductionRatePct > 15 ? "High" : "Medium",
              action: `Review statutory & benefit deductions (${deductionRatePct}% of gross)`,
              detail: `Total deductions equal ${formatPKR(k.totalDeduction)} (Net payout ${formatPKR(k.netSalary)}) — verify tax, PF, and health deduction reconciliations.`,
              metricTag: formatPKR(k.totalDeduction),
            });
          }
          if (k.highestAvgSalaryCampus.avgSalary > 0) {
            items.push({
              priority: "Watch",
              action: `Benchmark pay bands at ${k.highestAvgSalaryCampus.campusName} & ${k.highestAvgSalaryDepartment.department}`,
              detail: `Highest average pay campus (PKR ${fmt(k.highestAvgSalaryCampus.avgSalary)}/staff) and department (PKR ${fmt(k.highestAvgSalaryDepartment.avgSalary)}/staff).`,
              metricTag: `PKR ${fmt(k.highestAvgSalaryCampus.avgSalary)} avg`,
            });
          }
          return items;
        })()}
        methodologyTip="Flags the highest gross-payroll campus, overall deduction-to-gross ratio, and top average-salary campus/department benchmarks."
      />

      {/* ---------- 6 INTERACTIVE FILTER DROPDOWNS (2x3 GRID) ---------- */}
      <div
        className="card"
        aria-busy={loading}
        style={{
          margin: "14px 0",
          padding: "16px 18px",
        }}
      >
        {loading && (
          <div
            className="nx-route-progress"
            role="progressbar"
            aria-label="Updating payroll filters"
          />
        )}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <span className="filters-label" style={{ padding: 0 }}>
            <Filter size={16} /> Payroll Filters (Department, CampusName,
            RegionCode, Employee Type, EmployeeName, PayMonth)
          </span>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {payMonthsList.length > 0 && (
              <div className="date-preset-group" role="group" aria-label="Quick pay month presets">
                <div className="date-preset-pills">
                  <button
                    type="button"
                    className={`date-preset-pill ${filters.payMonth === latestPayMonth ? "active" : ""}`}
                    onClick={() => updateFilter("payMonth", latestPayMonth)}
                    title={`Latest Pay Month (${latestPayMonth})`}
                  >
                    MTD
                  </button>
                  {prevPayMonth && (
                    <button
                      type="button"
                      className={`date-preset-pill ${filters.payMonth === prevPayMonth ? "active" : ""}`}
                      onClick={() => updateFilter("payMonth", prevPayMonth)}
                      title={`Previous Pay Month (${prevPayMonth})`}
                    >
                      Prev Mo
                    </button>
                  )}
                  <button
                    type="button"
                    className={`date-preset-pill ${!filters.payMonth ? "active" : ""}`}
                    onClick={() => updateFilter("payMonth", "")}
                    title="All Pay Months (YTD)"
                  >
                    YTD / All
                  </button>
                </div>
              </div>
            )}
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
                <RotateCcw size={14} /> Reset all 6 filters
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: 12,
          }}
        >
          <SearchSelect
            className="select"
            aria-label="Department"
            value={filters.department ?? ""}
            onChange={(e) => updateFilter("department", e.target.value)}
          >
            <option value="">Department: All Departments</option>
            {data.filterOptions.departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="CampusName"
            value={filters.campusName ?? ""}
            onChange={(e) => updateFilter("campusName", e.target.value)}
          >
            <option value="">CampusName: All Campuses</option>
            {data.filterOptions.campusNames.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="RegionCode"
            value={filters.regionCode ?? ""}
            onChange={(e) => updateFilter("regionCode", e.target.value)}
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
            aria-label="Employee Type"
            value={filters.employeeType ?? ""}
            onChange={(e) =>
              updateFilter(
                "employeeType",
                e.target.value as EmployeeType | "",
              )
            }
          >
            <option value="">Employee Type: All Types</option>
            {data.filterOptions.employeeTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="EmployeeName"
            value={filters.employeeName ?? ""}
            onChange={(e) => updateFilter("employeeName", e.target.value)}
          >
            <option value="">EmployeeName: All Employees</option>
            {data.filterOptions.employeeNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </SearchSelect>

          <SearchSelect
            className="select"
            aria-label="PayMonth"
            value={filters.payMonth ?? ""}
            onChange={(e) => updateFilter("payMonth", e.target.value)}
          >
            <option value="">PayMonth: All Pay Months</option>
            {data.filterOptions.payMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </SearchSelect>
        </div>
      </div>

      {/* ---------- 2. 5 KPI SCORECARDS ---------- */}
      <div
        className="kpi-grid"
        style={{
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
        }}
      >
        <KpiCard
          index={0}
          label="TotalGrossSalary (PKR)"
          value={k.totalGrossSalary}
          icon="wallet"
          variant="featured"
          hint={formatPKR(k.totalGrossSalary)}
          comparison={grossComp}
        />
        <KpiCard
          index={1}
          label="TotalDeduction (PKR)"
          value={k.totalDeduction}
          icon="calculator"
          hint={`Tax, PF & Health (${formatPKR(k.totalDeduction)})`}
          comparison={deductionComp}
        />
        <KpiCard
          index={2}
          label="NetSalary (PKR)"
          value={k.netSalary}
          icon="badge"
          variant="gold"
          hint={formatPKR(k.netSalary)}
          comparison={netComp}
        />
        <KpiCard
          index={3}
          label="Campus With Highest Avg Salary"
          value={k.highestAvgSalaryCampus.avgSalary}
          icon="cap"
          hint={k.highestAvgSalaryCampus.campusName}
          comparison={topCampusComp}
        />
        <KpiCard
          index={4}
          label="Department With Highest Salary"
          value={k.highestAvgSalaryDepartment.avgSalary}
          icon="users"
          hint={k.highestAvgSalaryDepartment.department}
          comparison={topDeptComp}
        />
      </div>

      {/* ---------- 3. TOP CHARTS (2-COLUMN GRID) ---------- */}
      {isEmpty ? (
        <div style={{ marginTop: 14 }}>
          <NoDataState message="No data available" />
        </div>
      ) : (
        <>
          <StorySection
            step={1}
            title="Gross vs. Net Payroll & Multi-Year Headcount Trajectory"
            question="How does TotalGrossSalary compare against NetSalary and Avg Monthly HC By Year?"
            decision="Align annual compensation increments with headcount productivity across regions."
          >
            <div className="grid-2-even">
              {/* Left: TotalGrossSalary vs NetSalary (Grouped Bar Chart) */}
              <Card
                title={`Net Payroll Is ${(100 - deductionRatePct).toFixed(1)}% of Gross (${formatPKR(k.netSalary)} Net vs ${formatPKR(k.totalGrossSalary)} Gross)`}
                sub="Monthly grouped bar comparison of TotalGrossSalary vs NetSalary (PKR)"
                decision="Audit monthly gross-to-net variance whenever payroll disbursement shifts by >3%."
              >
                <div style={{ width: "100%", height: 285 }}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                    <BarChart
                      data={data.grossVsNetTrend}
                      margin={{ top: 18, right: 14, left: 2, bottom: 4 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke={INK.grid}
                        strokeDasharray="3 6"
                      />
                      <XAxis
                        dataKey="payMonth"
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
                        tickFormatter={(v) =>
                          `${(Number(v) / 1_000_000).toFixed(1)}M`
                        }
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
                        dataKey="TotalGrossSalary"
                        fill={CHART[0]}
                        radius={[5, 5, 0, 0]}
                        barSize={14}
                      />
                      <Bar
                        dataKey="NetSalary"
                        fill={CHART[1]}
                        radius={[5, 5, 0, 0]}
                        barSize={14}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="legend" style={{ justifyContent: "center" }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    TotalGrossSalary
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[1] }} />
                    NetSalary
                  </span>
                </div>
              </Card>

              {/* Right: TotalGrossSalary (line) vs Avg Monthly HC By Year (bar combo chart) */}
              <Card
                title={`Payroll & Headcount Scale: ${fmt(data.yearlyGrossVsHc[data.yearlyGrossVsHc.length - 1]?.AvgMonthlyHC ?? 0)} Avg Monthly Staff`}
                sub="Bars: Avg Monthly HC · Line: TotalGrossSalary (PKR)"
                decision="Benchmark average payroll cost per employee against annual staffing expansion."
              >
                <div style={{ width: "100%", height: 285 }}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                    <ComposedChart
                      data={data.yearlyGrossVsHc}
                      margin={{ top: 18, right: 18, left: 2, bottom: 4 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke={INK.grid}
                        strokeDasharray="3 6"
                      />
                      <XAxis
                        dataKey="year"
                        stroke={INK.muted}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        yAxisId="hc"
                        stroke={INK.muted}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        yAxisId="gross"
                        orientation="right"
                        stroke={CHART[1]}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) =>
                          `${(Number(v) / 1_000_000).toFixed(1)}M`
                        }
                      />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (!active || !payload?.length) return null;
                          return (
                            <div className="tip">
                              <div className="tip-title">Year {label}</div>
                              {payload.map((entry) => (
                                <div key={entry.name} className="tip-row">
                                  <span>{entry.name}</span>
                                  <b className="num">
                                    {entry.name === "TotalGrossSalary"
                                      ? `PKR ${Number(entry.value ?? 0).toLocaleString("en-US")}`
                                      : `${Number(entry.value ?? 0)} staff`}
                                  </b>
                                </div>
                              ))}
                            </div>
                          );
                        }}
                      />
                      <Bar
                        yAxisId="hc"
                        dataKey="AvgMonthlyHC"
                        name="Avg Monthly HC"
                        fill={CHART[0]}
                        radius={[8, 8, 0, 0]}
                        barSize={44}
                      />
                      <Line
                        yAxisId="gross"
                        type="monotone"
                        dataKey="TotalGrossSalary"
                        name="TotalGrossSalary"
                        stroke={CHART[1]}
                        strokeWidth={3}
                        dot={{
                          r: 5,
                          fill: "#fff",
                          stroke: CHART[1],
                          strokeWidth: 2.5,
                        }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <div className="legend" style={{ justifyContent: "center" }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    Avg Monthly HC (Bars)
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[1] }} />
                    TotalGrossSalary (Line)
                  </span>
                </div>
              </Card>
            </div>
          </StorySection>

          {/* ---------- 4. MIDDLE CHART (FULL WIDTH): DEDUCTIONS BREAKDOWN COMBO CHART ---------- */}
          <StorySection
            step={2}
            title="Deductions Breakdown: TotalDeduction vs. Tax, ProvidentFund & HealthInsurance"
            question="How is TotalDeduction split across statutory Tax, ProvidentFund, and HealthInsurance?"
            decision="Monitor provident fund and health insurance matching contributions across employee tiers."
          >
            <Card
              title={`Statutory & Benefit Deductions Equal ${deductionRatePct}% of Gross (${formatPKR(k.totalDeduction)})`}
              sub="Line: TotalDeduction · Bars: Tax, ProvidentFund, and HealthInsurance (PKR)"
              decision="Reconcile monthly tax withholding, provident fund, and health insurance deductions before payroll closing."
            >
              <div style={{ width: "100%", height: 295 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <ComposedChart
                    data={data.deductionsTrend}
                    margin={{ top: 18, right: 20, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      stroke={INK.grid}
                      strokeDasharray="3 6"
                    />
                    <XAxis
                      dataKey="payMonth"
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
                      tickFormatter={(v) => `${(Number(v) / 1_000).toFixed(0)}K`}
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
                      dataKey="Tax"
                      fill={CHART[3]}
                      radius={[4, 4, 0, 0]}
                      barSize={14}
                    />
                    <Bar
                      dataKey="ProvidentFund"
                      fill={CHART[0]}
                      radius={[4, 4, 0, 0]}
                      barSize={14}
                    />
                    <Bar
                      dataKey="HealthInsurance"
                      fill={CHART[2]}
                      radius={[4, 4, 0, 0]}
                      barSize={14}
                    />
                    <Line
                      type="monotone"
                      dataKey="TotalDeduction"
                      stroke={CHART[1]}
                      strokeWidth={3}
                      dot={{ r: 4, fill: "#fff", stroke: CHART[1], strokeWidth: 2 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="legend" style={{ justifyContent: "center" }}>
                <span className="legend-item">
                  <span className="swatch" style={{ background: CHART[1] }} />
                  TotalDeduction (Line)
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ background: CHART[3] }} />
                  Tax
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ background: CHART[0] }} />
                  ProvidentFund
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ background: CHART[2] }} />
                  HealthInsurance
                </span>
              </div>
            </Card>
          </StorySection>

          {/* ---------- 5. BREAKDOWN TABLES & VISUAL CARDS (2x2 GRID) ---------- */}
          <StorySection
            step={3}
            title="Dimensional Payroll Breakdowns (Campus, Department, Designation & Employee Type)"
            question="Where are headcount and average compensation concentrated?"
            decision="Review high-cost campuses and designations against student enrollment and revenue contribution."
          >
            <div className="grid-2-even">
              {/* 1. Campus Name Table */}
              <Card
                title={
                  topCostCampus
                    ? `${topCostCampus.name} Leads Campus Payroll (${formatPKR(topCostCampus.totalGrossSalary)})`
                    : "Campus Name Payroll Breakdown"
                }
                sub="Campus Name, Avg HC, Avg / Emp, Gross Pay"
                decision={
                  topCostCampus
                    ? `Track payroll-to-enrollment ratio at ${topCostCampus.name} (${fmt(topCostCampus.avgMonthlyHC)} avg staff).`
                    : "Track payroll-to-enrollment ratios across campuses."
                }
              >
                <div
                  className={
                    data.campusBreakdown.length > 12
                      ? "table-wrap mobile-cards desktop-scroll"
                      : "table-wrap mobile-cards"
                  }
                >
                  <table className="table compact-4col">
                    <thead>
                      <tr>
                        <th>Campus Name</th>
                        <th className="r">Avg HC</th>
                        <th className="r">Avg / Emp</th>
                        <th className="r">Gross Pay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.campusBreakdown.map((row) => (
                        <tr key={row.name}>
                          <td className="mobile-primary" data-label="Campus Name">
                            <b>{row.name}</b>
                          </td>
                          <td className="r num" data-label="Avg HC">{fmt(row.avgMonthlyHC)}</td>
                          <td className="r num" data-label="Avg / Emp">
                            PKR {fmt(row.avgSalaryPerEmployee)}
                          </td>
                          <td className="r num" data-label="Gross Pay">
                            <b>PKR {fmt(row.totalGrossSalary)}</b>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* 2. Department Table */}
              <Card
                title={
                  topCostDept
                    ? `${topCostDept.name} Leads Department Payroll (${formatPKR(topCostDept.totalGrossSalary)})`
                    : "Department Payroll Breakdown"
                }
                sub="Department, Avg HC, Avg / Emp, Gross Pay"
                decision={
                  topCostDept
                    ? `Monitor departmental salary band consistency in ${topCostDept.name} (${fmt(topCostDept.avgMonthlyHC)} avg staff).`
                    : "Monitor departmental salary band consistency."
                }
              >
                <div
                  className={
                    data.departmentBreakdown.length > 12
                      ? "table-wrap mobile-cards desktop-scroll"
                      : "table-wrap mobile-cards"
                  }
                >
                  <table className="table compact-4col">
                    <thead>
                      <tr>
                        <th>Department</th>
                        <th className="r">Avg HC</th>
                        <th className="r">Avg / Emp</th>
                        <th className="r">Gross Pay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.departmentBreakdown.map((row) => (
                        <tr key={row.name}>
                          <td className="mobile-primary" data-label="Department">
                            <b>{row.name}</b>
                          </td>
                          <td className="r num" data-label="Avg HC">{fmt(row.avgMonthlyHC)}</td>
                          <td className="r num" data-label="Avg / Emp">
                            PKR {fmt(row.avgSalaryPerEmployee)}
                          </td>
                          <td className="r num" data-label="Gross Pay">
                            <b>PKR {fmt(row.totalGrossSalary)}</b>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* 3. Designation Table + Visual Distribution Chart */}
              <Card
                title={
                  topDesignation
                    ? `${topDesignation.name} Tops Designation Gross Pay (${formatPKR(topDesignation.totalGrossSalary)})`
                    : "Designation Breakdown & Distribution"
                }
                sub="Designation table paired with Avg Salary visual ranking"
                decision="Standardize designation pay bands to minimize unplanned grade variance."
              >
                <BarList
                  rows={data.designationBreakdown.map((r) => ({
                    label: r.name,
                    value: r.avgSalaryPerEmployee,
                    title: `${r.name} · Avg PKR ${fmt(r.avgSalaryPerEmployee)}`,
                  }))}
                  color="var(--c1)"
                  sortDesc
                />
                <div
                  className={
                    data.designationBreakdown.length > 10
                      ? "table-wrap mobile-cards desktop-scroll"
                      : "table-wrap mobile-cards"
                  }
                  style={{ marginTop: 12 }}
                >
                  <table className="table compact-4col">
                    <thead>
                      <tr>
                        <th>Designation</th>
                        <th className="r">Avg HC</th>
                        <th className="r">Avg / Emp</th>
                        <th className="r">Gross Pay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.designationBreakdown.map((row) => (
                        <tr key={row.name}>
                          <td className="mobile-primary" data-label="Designation">
                            <b>{row.name}</b>
                          </td>
                          <td className="r num" data-label="Avg HC">{fmt(row.avgMonthlyHC)}</td>
                          <td className="r num" data-label="Avg / Emp">
                            PKR {fmt(row.avgSalaryPerEmployee)}
                          </td>
                          <td className="r num" data-label="Gross Pay">
                            <b>PKR {fmt(row.totalGrossSalary)}</b>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* 4. Employee Type Table + Visual Distribution Chart */}
              <Card
                className="salary-type-donut-card"
                title={
                  topEmpType
                    ? `${topEmpType.name} Accounts for Largest Payroll Share (${formatPKR(topEmpType.totalGrossSalary)})`
                    : "Employee Type Breakdown & Share"
                }
                sub="Employee Type table paired with Gross Pay Donut share"
                decision="Balance permanent, contract, and visiting faculty mix across academic terms."
              >
                <Donut
                  data={data.employeeTypeBreakdown.map((r) => ({
                    name: r.name,
                    value: r.totalGrossSalary,
                  }))}
                  colors={[CHART[0], CHART[1], CHART[2], CHART[4], CHART[5]]}
                  centerLabel="Gross Payroll PKR"
                  unit="PKR"
                />
                <div className="table-wrap mobile-cards" style={{ marginTop: 14 }}>
                  <table className="table compact-4col">
                    <thead>
                      <tr>
                        <th>Employee Type</th>
                        <th className="r">Avg HC</th>
                        <th className="r">Avg / Emp</th>
                        <th className="r">Gross Pay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.employeeTypeBreakdown.map((row) => (
                        <tr key={row.name}>
                          <td className="mobile-primary" data-label="Employee Type">
                            <b>{row.name}</b>
                          </td>
                          <td className="r num" data-label="Avg HC">{fmt(row.avgMonthlyHC)}</td>
                          <td className="r num" data-label="Avg / Emp">
                            PKR {fmt(row.avgSalaryPerEmployee)}
                          </td>
                          <td className="r num" data-label="Gross Pay">
                            <b>PKR {fmt(row.totalGrossSalary)}</b>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </StorySection>

          {/* ---------- 6. FULL-WIDTH BOTTOM TABLE: EMPLOYEE SALARY DETAIL TABLE ---------- */}
          <StorySection
            step={4}
            title="Employee Salary Detail Table"
            question="Individual employee monthly compensation and deduction ledger"
          >
            <Card
              className="student-summary-card"
              title="Employee Salary Detail Table"
              sub={
                (data.employeeDetailTotal ?? 0) > data.employeeDetailRows.length
                  ? `Top ${fmt(data.employeeDetailRows.length)} of ${fmt(data.employeeDetailTotal ?? 0)} employees by salary · pick an employee, campus or department above to see anyone else`
                  : `Showing ${searchedEmployees.length} employees`
              }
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
                    placeholder="Search employee ID, name, dept, campus..."
                    aria-label="Search employee salary table"
                    className="student-summary-search-input"
                  />
                </div>
              }
            >
              <div className="table-wrap wide-table mobile-cards">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Emp ID</th>
                      <th>Employee Name</th>
                      <th>Department</th>
                      <th>Designation</th>
                      <th>Campus</th>
                      <th className="r">Avg Salary</th>
                      <th className="r">Deductions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedEmployees.map((row, idx) => (
                      <tr key={`${row.employeeId}-${idx}`}>
                        <td className="num" data-label="Employee ID">
                          <b>{row.employeeId}</b>
                        </td>
                        <td className="mobile-primary" data-label="Employee Name">
                          <b>{row.employeeName}</b>
                        </td>
                        <td data-label="Department">{row.department}</td>
                        <td data-label="Designation">{row.designation}</td>
                        <td data-label="Campus">{row.campusName}</td>
                        <td className="r num" style={{ color: "var(--good)" }} data-label="Avg Monthly Salary">
                          <b>PKR {fmt(row.avgMonthlySalary)}</b>
                        </td>
                        <td className="r num" style={{ color: "var(--bad)" }} data-label="Avg Monthly Deduction">
                          PKR {fmt(row.avgMonthlyDeduction)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pager">
                <span style={{ marginRight: "auto" }}>
                  Showing{" "}
                  {searchedEmployees.length === 0 ? 0 : page * pageSize + 1}–
                  {Math.min((page + 1) * pageSize, searchedEmployees.length)} of{" "}
                  {fmt(searchedEmployees.length)} employees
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
        Intelligence · Updated till {data.meta.updatedTillMonth} · Live Data •
        sample data
      </p>
    </>
  );
}

