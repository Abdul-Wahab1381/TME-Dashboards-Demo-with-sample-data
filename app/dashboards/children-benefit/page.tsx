import { Clock, TrendingUp, UserCheck, School, Sparkles } from "lucide-react";
import Sidebar from "@/components/shell/Sidebar";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import FilterBar from "@/components/ui/FilterBar";
import { DataNotes } from "@/components/ui/DataNotice";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import KpiCard from "@/components/ui/KpiCard";
import StorySection, { Card, Insight } from "@/components/ui/StorySection";
import BarList from "@/components/ui/BarList";
import HeroVisual from "@/components/edu/HeroVisual";
import { AreaTrend, Columns, Donut } from "@/components/charts/Charts";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { getChildrenBenefitPrev, getChildrenBenefitView } from "@/lib/data/children-benefit";
import type { Filters } from "@/lib/data/children-benefit/types";
import { computeSeriesForecast } from "@/lib/forecast";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART, RAMP, STATUS } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";
import { BranchTable, DetailTable, TopEmployeesTable } from "./Tables";

export const metadata = { title: "Children Benefit · NSE BI" };

const REGION_NAMES: Record<string, string> = { NR: "North", CR: "Central", SR: "South", KR: "KPK" };

export default async function ChildrenBenefitPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const filters: Filters = { region: sp.region, brand: sp.brand, branch: sp.branch, discount: sp.discount, status: sp.status };
  const [v, prev] = await Promise.all([getChildrenBenefitView(filters), getChildrenBenefitPrev(filters)]);
  const t = v.totals;
  const VS = "vs 30 days ago";

  // ---- plain-language story numbers ----
  const g24 = v.growth.find((g) => g.year === "2024")?.children ?? 0;
  const g25 = v.growth.find((g) => g.year === "2025")?.children ?? 0;
  const g26 = v.growth.find((g) => g.year === "2026")?.children ?? 0;
  const peak = v.growth.reduce((a, b) => (b.children > a.children ? b : a), v.growth[0]);
  const active = v.status.find((s) => s.name === "Active")?.value ?? 0;
  const sos = v.status.find((s) => s.name === "SOS")?.value ?? 0;
  const suspended = v.status.find((s) => s.name === "Suspended")?.value ?? 0;
  const topBrand = v.brand[0];
  const topTier = [...v.tier].sort((a, b) => b.value - a.value)[0];
  const topDept = v.departments[0];
  const multi = v.topEmployees.filter((e) => e.children >= 3).length;
  const benefitForecast = computeSeriesForecast({
    // the current year is still running, so it would look like a drop: forecast from completed years only
    points: v.growth.filter((g) => g.year !== String(new Date().getFullYear())).map((g) => ({ label: g.year, value: g.children })),
    metricName: "Annual Staff Children Benefit Intake",
    unitType: "count",
    higherIsBetter: true,
    nextPeriodLabel: "Next Admission Year",
  });

  const topBranch = v.branchesTop[0];
  const benefitNextSteps: NextStepItem[] = t.children === 0
    ? []
    : [
        ...(sos + suspended > 0
          ? [{
              priority: "High" as const,
              action: `Audit ${fmt(sos + suspended)} inactive (SOS & Suspended) fee-waiver records`,
              detail: `${fmt(sos)} SOS and ${fmt(suspended)} Suspended children still appear on the benefit ledger — verify billing waivers are closed promptly.`,
              metricTag: `${fmt(sos + suspended)} to audit`,
            }]
          : []),
        ...(topBranch
          ? [{
              priority: "Medium" as const,
              action: `Review budget concentration at ${topBranch.branch}`,
              detail: `Highest beneficiary campus (${fmt(topBranch.total)} children · ${fmt(topBranch.active)} active)${topBrand ? `; ${topBrand.name} holds ${pct(topBrand.value, t.children, 0)} of all seats` : ""}.`,
              metricTag: `${fmt(topBranch.total)} seats`,
            }]
          : topBrand
            ? [{
                priority: "Medium" as const,
                action: `Review fee-waiver budget allocation for ${topBrand.name}`,
                detail: `${topBrand.name} accounts for ${pct(topBrand.value, t.children, 0)} (${fmt(topBrand.value)} children) of total staff benefit seats.`,
                metricTag: `${fmt(topBrand.value)} seats`,
              }]
            : []),
        ...(multi > 0
          ? [{
              priority: "Watch" as const,
              action: `Verify multi-child eligibility for ${fmt(multi)} staff with 3+ children`,
              detail: `${pct(t.full, t.children, 0)} (${fmt(t.full)}) of seats carry a 100% tuition waiver; confirm policy caps in ${topDept?.department ?? "top departments"}.`,
              metricTag: `${fmt(multi)} staff`,
            }]
          : []),
      ];

  // Hero story: brands from smallest to largest share, one bar every 3 s.
  const brandsAsc = [...v.brand].sort((a, b) => a.value - b.value);
  const heroItems = brandsAsc.map((b, i) => {
    const share = pctNum(b.value, t.children);
    const last = i === brandsAsc.length - 1;
    const insight = last ? "Top brand" : i === brandsAsc.length - 2 ? "Strong share" : share >= 10 ? "Solid share" : share >= 2 ? "Small share" : "Very low uptake";
    // theme ramp: lighter green for small shares → deep green, gold for the top brand
    const color = last ? RAMP[RAMP.length - 1] : RAMP[Math.min(i, RAMP.length - 2) + Math.max(0, (RAMP.length - 1) - brandsAsc.length)];
    return { label: b.name, pct: share, color, detail: `${fmt(b.value)} children`, insight };
  });

  return (
    <div className="shell">
      <Sidebar active="/dashboards/children-benefit" />

      <main className="main">
        <div className="topbar">
          <div className="crumbs">Employee Dashboards / <b>Children Benefit</b></div>
          <div className="topbar-right">
            <DataStatusBadge hasData={t.children > 0} />
            <span className="badge"><Clock size={13} /> Data till {v.meta.dataUpdatedTill} · {v.meta.refreshRule}</span>
            <ThemeToggle />
          </div>
        </div>

        {v.meta.error && (
          <div className="live-error-banner" role="alert">
            <div>
              <b>Unable to load live data</b> — {v.meta.error}
            </div>
            <a href="/dashboards/children-benefit" className="btn-ghost">
              Retry
            </a>
          </div>
        )}

        {/* ---------- HERO: the headline story ---------- */}
        <section className="hero hero-split">
          <div className="hero-mesh" aria-hidden />
          <div className="hero-left">
            <div className="hero-kicker">Employee · Children Benefit</div>
            <h1>Staff children benefit</h1>
            <p className="hero-lead"><b>{fmt(t.children)}</b> staff children study on a fee benefit. <b>{pct(t.full, t.children, 0)}</b> study free.</p>
            <div className="hero-tags">
              <span className="hero-tag"><TrendingUp size={15} /> Peak year <b>{peak?.year ?? "—"}</b></span>
              <span className="hero-tag"><UserCheck size={15} /> <b>{pct(active, t.children, 0)}</b> still studying</span>
              <span className="hero-tag warn"><School size={15} /> <b>{fmt(sos + suspended)}</b> need a check</span>
            </div>
            <div className="hero-kpis">
              <KpiCard
                index={0}
                label="Children on benefit"
                value={t.children}
                icon="student"
                hint="Total seats given"
                comparison={buildKpiComparison({
                  current: t.children,
                  previous: prev?.children ?? null,
                  polarity: "neutral",
                  label: VS,
                  prevDisplay: prev ? fmt(prev.children) : undefined,
                })}
              />
              <KpiCard
                index={1}
                label="Fully free (100%)"
                value={pctNum(t.full, t.children)}
                format="pct"
                icon="badge"
                variant="gold"
                hint={`${fmt(t.full)} children`}
                progress={pctNum(t.full, t.children)}
                comparison={buildKpiComparison({
                  current: pctNum(t.full, t.children),
                  previous: prev ? pctNum(prev.full, prev.children) : null,
                  mode: "pts",
                  polarity: "neutral",
                  label: VS,
                  prevDisplay: `${pctNum(t.half + t.quarter, t.children).toFixed(1)}%`,
                })}
              />
            </div>
          </div>
          <HeroVisual title="Children by school brand" items={heroItems} />
        </section>

        {/* ---------- 2-MINUTE EXECUTIVE BRIEF ---------- */}
        <ExecutiveBrief
          title="Staff Children Benefit Executive Brief — 2-Minute Summary"
          subtitle="Live HRMS fee-waiver utilization, brand concentration & SOS audit watchlist"
          items={
            t.children === 0
              ? [
                  {
                    tone: "amber",
                    badge: "0 Matching Records",
                    text: (
                      <>
                        <b>No data available for the selected criteria:</b> Clear
                        active region, brand, branch, discount, or status filters
                        to inspect live benefit records.
                      </>
                    ),
                  },
                ]
              : [
                  {
                    tone: "green",
                    badge: `${pct(active, t.children, 0)} Active`,
                    text: (
                      <>
                        <b>Active Enrollment & Full Waivers:</b>{" "}
                        <b>{fmt(active)}</b> of <b>{fmt(t.children)}</b> benefit
                        children are actively studying, with{" "}
                        <b>{fmt(t.full)}</b> ({pct(t.full, t.children, 0)}) on a
                        100% tuition waiver.
                      </>
                    ),
                  },
                  {
                    tone: "blue",
                    badge: `${fmt(t.employees)} Staff Beneficiaries`,
                    text: (
                      <>
                        <b>Benefit Standing:</b> <b>{fmt(t.employees)}</b>{" "}
                        employees utilize the benefit (averaging{" "}
                        <b>{t.avgPerEmp.toFixed(1)}</b> children per staff
                        member), led by <b>{topBrand?.name ?? "N/A"}</b> (
                        <b>{fmt(topBrand?.value ?? 0)}</b> children) and{" "}
                        <b>{topDept?.department ?? "N/A"}</b>.
                      </>
                    ),
                  },
                  {
                    tone: sos + suspended > 0 ? "amber" : "green",
                    badge: `${fmt(sos + suspended)} Inactive Audit`,
                    text: (
                      <>
                        <b>Policy & Status Watchlist:</b> <b>{fmt(sos)}</b>{" "}
                        children are marked SOS and <b>{fmt(suspended)}</b>{" "}
                        Suspended (plus <b>{fmt(multi)}</b> top staff with 3+
                        children) — confirm fee waivers are closed for exited
                        records.
                      </>
                    ),
                  },
                ]
          }
        />

        <ForecastCard forecast={benefitForecast} />

        <NextStepsBrief
          title="Children Benefit Next Steps"
          subtitle="Priority waiver audits, campus concentration & eligibility checks"
          items={benefitNextSteps}
          methodologyTip="Flags exited (SOS/Suspended) students still on benefit records, top-concentration campuses/brands for budget review, and multi-child (3+) policy verifications."
        />

        {/* ---------- FILTERS ---------- */}
        <FilterBar
          filters={[
            { key: "region", label: "Regions", options: v.options.region.map((r) => ({ value: r, label: REGION_NAMES[r] ? `${REGION_NAMES[r]} (${r})` : r })) },
            { key: "brand", label: "Brands", options: v.options.brand.map((b) => ({ value: b, label: b })) },
            { key: "branch", label: "Branches", options: v.options.branch.map((b) => ({ value: b, label: b })) },
            { key: "discount", label: "Discounts", options: v.options.discount.map((d) => ({ value: d, label: `${d}%` })) },
            { key: "status", label: "Statuses", options: v.options.status.map((s) => ({ value: s, label: s })) },
          ]}
        />

        {/* ---------- KPI ROW ---------- */}
        <div className="kpi-grid kpi-4">
          <KpiCard
            index={0}
            label="Staff using benefit"
            value={t.employees}
            icon="users"
            variant="featured"
            hint="Employees with at least 1 child"
            comparison={buildKpiComparison({
              current: t.employees,
              previous: prev?.employees ?? null,
              polarity: "neutral",
              label: VS,
              prevDisplay: prev ? fmt(prev.employees) : undefined,
            })}
          />
          <KpiCard
            index={2}
            label="Children per staff"
            value={t.avgPerEmp}
            format="dec1"
            icon="calculator"
            hint="Average per employee"
            comparison={buildKpiComparison({
              current: t.avgPerEmp,
              previous: prev?.avgPerEmp ?? null,
              mode: "pct",
              polarity: "neutral",
              label: VS,
            })}
          />
          <KpiCard
            index={4}
            label="Half fee (50%)"
            value={pctNum(t.half, t.children)}
            format="pct"
            icon="percent"
            hint={`${fmt(t.half)} children`}
            progress={pctNum(t.half, t.children)}
            comparison={buildKpiComparison({
              current: pctNum(t.half, t.children),
              previous: prev ? pctNum(prev.half, prev.children) : null,
              mode: "pts",
              polarity: "neutral",
              label: VS,
            })}
          />
          <KpiCard
            index={5}
            label="Quarter off (25%)"
            value={pctNum(t.quarter, t.children)}
            format="pct"
            icon="percent"
            hint={`${fmt(t.quarter)} children`}
            progress={Math.max(2, pctNum(t.quarter, t.children))}
            comparison={buildKpiComparison({
              current: pctNum(t.quarter, t.children),
              previous: prev ? pctNum(prev.quarter, prev.children) : null,
              mode: "pts",
              polarity: "neutral",
              label: VS,
            })}
          />
        </div>
        <DataNotes notes={v.meta.notes} />

        {t.children === 0 ? (
          <div style={{ marginTop: 16 }}>
            <NoDataState message="No data available" />
          </div>
        ) : (
          <>
            {/* 1. GROWTH */}
            <StorySection step={1} title="How fast is the benefit growing?" question="New benefit children by admission year"
              decision="Plan next year's benefit budget from this trend.">
              <div className="grid-2">
                <Card title="Children added each year" sub="By year of admission">
                  <AreaTrend data={v.growth} x="year" y="children" unit="Children" />
                </Card>
                <Card title="What this means" sub="Read in 10 seconds">
                  {peak && <Insight><b>{peak.year}</b> was the biggest year with <b>{fmt(peak.children)}</b> new benefit children.</Insight>}
                  <Insight>{g25 >= g24 ? <>2025 grew to <b>{fmt(g25)}</b>.</> : <>2025 was <b>{pct(g24 - g25, g24, 0)} lower</b> than 2024 ({fmt(g25)} vs {fmt(g24)}).</>}</Insight>
                  <Insight>2026 so far (till Nov): <b>{fmt(g26)}</b> children.</Insight>
                  <Insight>Before 2024 almost no records exist — check if older data was loaded.</Insight>
                </Card>
              </div>
            </StorySection>

            {/* 2. GENEROSITY */}
            <StorySection step={2} title="How generous is the benefit?" question="Share of children by discount level"
              decision="Review if 100% waivers need a limit per employee.">
              <div className="grid-2-even">
                <Card title="Children by discount" sub="100% = studies free">
                  <Donut data={v.discount} colors={[CHART[0], CHART[1], CHART[3]]} centerLabel="children" unit="Children" />
                </Card>
                <Card title="Children by academic tier" sub="Which school level they are in">
                  <Columns data={v.tier} unit="Children" />
                  <Insight><b>{topTier?.name ?? "N/A"}</b> has the most benefit children ({fmt(topTier?.value ?? 0)}). Highlighted in gold.</Insight>
                </Card>
              </div>
            </StorySection>

            {/* 3. WHERE */}
            <StorySection step={3} title="Where do these children study?" question="By school brand and branch"
              decision="Check seat capacity at the busiest branches.">
              <div className="grid-2">
                <Card title="Busiest branches" sub="Top 8 branches by benefit children">
                  <BranchTable rows={v.branchesTop} />
                </Card>
                <Card title="Children by school brand" sub="Gold = largest brand">
                  <Columns data={v.brand} unit="Children" />
                </Card>
              </div>
            </StorySection>

            {/* 4. STATUS */}
            <StorySection step={4} title="Are these children still enrolled?" question="Enrollment status of benefit children"
              decision="Stop the benefit for SOS and suspended children.">
              <div className="grid-2-even">
                <Card title="Enrollment status" sub="Active = studying now">
                  <Donut data={v.status} colors={[STATUS.Active, STATUS.SOS, STATUS.Suspended]} centerLabel="children" unit="Children" />
                  <Insight><b>{fmt(sos)}</b> children are SOS and <b>{fmt(suspended)}</b> suspended. Confirm their benefit is closed.</Insight>
                </Card>
                <Card title="Status by region" sub="Active children per region">
                  <BarList rows={v.regions.map((r) => ({ label: REGION_NAMES[r.region] ? `${REGION_NAMES[r.region]} (${r.region})` : r.region, value: r.active, title: `Active ${r.active} · SOS ${r.sos} · Suspended ${r.suspended}` }))} color={STATUS.Active} />
                  <div style={{ height: 14 }} />
                  <BarList rows={v.regions.map((r) => ({ label: `${REGION_NAMES[r.region] ?? r.region} — SOS`, value: r.sos }))} color={STATUS.SOS} />
                  <div className="legend" style={{ marginTop: 12 }}>
                    <span className="legend-item"><span className="swatch" style={{ background: STATUS.Active }} />Active</span>
                    <span className="legend-item"><span className="swatch" style={{ background: STATUS.SOS }} />SOS</span>
                  </div>
                </Card>
              </div>
            </StorySection>

            {/* 5. WHO */}
            <StorySection step={5} title="Who uses the benefit most?" question="Departments and employees"
              decision="Check employees with many children against the policy limit.">
              <div className="grid-2-even">
                <Card title="Children by department" sub={`${topDept?.department ?? "-"} leads by far`}>
                  <BarList rows={v.departments.map((d) => ({ label: d.department, value: d.children, title: `${d.employees} employees · ${d.children} children` }))} sortDesc />
                </Card>
                <Card title="Employees with most children on benefit" sub="Top 10">
                  <TopEmployeesTable rows={v.topEmployees} />
                  <Insight><b>{multi}</b> of the top 10 employees have 3 or more children on benefit.</Insight>
                </Card>
              </div>
            </StorySection>

            {/* 6. DETAIL */}
            <StorySection step={6} title="Details" question="Record-level view (child names hidden for privacy)">
              <Card title="Benefit records" sub="Use filters above to narrow down">
                <DetailTable rows={v.rows} total={v.rowsTotal} />
              </Card>
            </StorySection>
          </>
        )}

        <p className="footnote"><Sparkles size={12} style={{ verticalAlign: "-1px" }} /> NSE Business Intelligence · {v.meta.refreshRule.toLowerCase()} · Last refresh {new Date(v.meta.refreshedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
      </main>
    </div>
  );
}
