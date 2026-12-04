import { GraduationCap, Target, TrendingUp, UserMinus } from "lucide-react";
import DashboardShell, { shortDate } from "@/components/shell/DashboardShell";
import { NoDataState } from "@/components/ui/DataStatusBadge";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import FilterBar from "@/components/ui/FilterBar";
import DataNotice from "@/components/ui/DataNotice";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import KpiCard from "@/components/ui/KpiCard";
import StorySection, { Card, Insight } from "@/components/ui/StorySection";
import BarList from "@/components/ui/BarList";
import HeroVisual from "@/components/edu/HeroVisual";
import { AreaTrend, Columns, CompareBars, Donut } from "@/components/charts/Charts";
import { getAdmissionsView } from "@/lib/data/admissions";
import { computeSeasonalForecast, computeSeriesForecast, pkNow } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";
import { CampusTable } from "./Tables";

export const metadata = { title: "Admissions · NSE BI" };

const REGION: Record<string, string> = { NR: "North", CR: "Central", SR: "South", KR: "KPK" };

export default async function AdmissionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const v = await getAdmissionsView({ period: sp.period, region: sp.region, brand: sp.brand, campus: sp.campus });

  if (!v) return <DashboardShell active="/dashboards/admissions" area="Student Dashboards" name="Admissions" live={false}>{null}</DashboardShell>;

  const t = v.totals;
  // Compare like with like: while the academic year is running, compare its COMPLETE months with the same months
  // last year. Not the full 12 months (showed -24%), and not the running month either (2 days of Dec against
  // the whole of last Dec showed +2.6% instead of +7.9%).
  const pk = pkNow();
  const acadStart = pk.month >= 6 ? pk.year : pk.year - 1;
  const isCurrentYear = v.meta.period.startsWith(String(acadStart));
  const runningIndex = isCurrentYear ? (pk.month + 6) % 12 : -1; // Jun = 0
  const doneMonths = isCurrentYear ? v.trend.slice(0, runningIndex) : [];
  const compareCur = isCurrentYear ? doneMonths.reduce((a, m) => a + m.admissions, 0) : t.admissions;
  const comparePrev = isCurrentYear ? doneMonths.reduce((a, m) => a + m.previous, 0) : t.admissionsPrev;
  const doneLabel = doneMonths.length > 1 ? `Jun–${doneMonths[doneMonths.length - 1].month}` : "Jun";
  const samePeriodLabel = isCurrentYear ? `same months last year (${doneLabel})` : "last year";
  const growth = comparePrev ? ((compareCur - comparePrev) / comparePrev) * 100 : 0;
  // month-end strength before the running month (the last point of the series is the running month)
  const prevClose = v.closing[v.closing.length - 2] ?? null;
  const achieved = pctNum(t.admAtTarget, t.target);
  const withTarget = v.campuses.filter((c) => c.target > 0);
  const behind = withTarget.filter((c) => c.admissions < c.target * 0.7);
  const best = [...withTarget].sort((a, b) => b.admissions / b.target - a.admissions / a.target)[0];
  const topSource = v.source.find((s) => s.name !== "Not Available");
  const unknownSource = v.source.find((s) => s.name === "Not Available")?.value ?? 0;
  const busiestMonth = [...v.trend].sort((a, b) => b.admissions - a.admissions)[0];
  const lostMost = [...v.campuses].sort((a, b) => b.sos + b.tout - (a.sos + a.tout))[0];
  const periodShort = v.meta.period.replace(/^20(\d\d)-20(\d\d)$/, "$1-$2");
  const campusOpts = v.options.campus.filter((c) => (!sp.region || c.r === sp.region) && (!sp.brand || c.b === sp.brand));
  const hasData = t.admissions > 0 || t.strengthNow > 0;
  const activeTrend = v.trend.filter((m) => m.admissions > 0);
  const useYearlyFallback = activeTrend.length < 2 && v.yearly.length >= 2;
  // Admissions are seasonal (big Aug peak), so the monthly forecast uses last year's same month x this
  // year's pace instead of a straight line, and ignores the month that is still running.
  const admissionsForecast = useYearlyFallback
    ? computeSeriesForecast({
        points: v.yearly.filter((y) => !y.name.startsWith(String(acadStart).slice(2))).map((y) => ({ label: y.name, value: y.value })),
        metricName: "Annual Admissions",
        unitType: "count",
        higherIsBetter: true,
        nextPeriodLabel: "Next Academic Year",
      })
    : computeSeasonalForecast({
        labels: v.trend.map((m) => m.month),
        current: v.trend.map((m) => m.admissions),
        previous: v.trend.map((m) => m.previous),
        runningIndex,
        metricName: "Monthly admissions",
        higherIsBetter: true,
      });

  const lowestTargetCampus = [...behind].sort((a, b) => a.admissions / a.target - b.admissions / b.target)[0];
  const admissionsNextSteps: NextStepItem[] = !hasData
    ? []
    : [
        ...(lowestTargetCampus
          ? [{
              priority: "High" as const,
              action: `Intervene at ${lowestTargetCampus.campus} to close its target gap`,
              detail: `${behind.length} of ${withTarget.length} targeted campuses are below 70% target (${fmt(lowestTargetCampus.admissions)} of ${fmt(lowestTargetCampus.target)} achieved at ${lowestTargetCampus.campus}).`,
              metricTag: `${Math.round((lowestTargetCampus.admissions / lowestTargetCampus.target) * 100)}% of target`,
            }]
          : []),
        ...(lostMost && lostMost.sos + lostMost.tout > 0
          ? [{
              priority: (lostMost.sos >= 20 ? "High" : "Medium") as "High" | "Medium",
              action: `Launch parent retention outreach at ${lostMost.campus}`,
              detail: `Highest student outflow in the selected view (${fmt(lostMost.sos)} SOS + ${fmt(lostMost.tout)} transfers out; ${fmt(t.leftAlready)} new admissions exited early).`,
              metricTag: `${fmt(lostMost.sos + lostMost.tout)} exits`,
            }]
          : []),
        ...(topSource
          ? [{
              priority: "Watch" as const,
              action: `Scale top acquisition channel (${topSource.name}) & audit unattributed leads`,
              detail: `${topSource.name} delivered ${fmt(topSource.value)} admissions, while ${pct(unknownSource, t.admissions, 0)} of records lack a recorded lead source.`,
              metricTag: `${fmt(topSource.value)} leads`,
            }]
          : []),
      ];

  return (
    <DashboardShell active="/dashboards/admissions" area="Student Dashboards" name="Admissions" dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      {/* HERO */}
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Student · Admissions {periodShort}</div>
          <h1>Admissions</h1>
          <p className="hero-lead"><b>{fmt(t.admissions)}</b> new admissions since June. Current strength (all enrolled students): <b>{fmt(t.strengthNow)}</b>.</p>
          <div className="hero-tags">
            {comparePrev > 0 && <span className="hero-tag"><TrendingUp size={15} /> <b>{growth >= 0 ? "+" : ""}{growth.toFixed(0)}%</b> vs {samePeriodLabel}</span>}
            {t.target > 0 && <span className="hero-tag"><Target size={15} /> <b>{achieved.toFixed(0)}%</b> of target</span>}
            <span className="hero-tag warn"><UserMinus size={15} /> <b>{fmt(t.sos)}</b> left (SOS)</span>
          </div>
          <div className="hero-kpis">
            <KpiCard index={0} label="New admissions" value={t.admissions} icon="cap" hint={`Academic year ${periodShort} (Jun–May)`} comparison={buildKpiComparison({ current: compareCur, previous: comparePrev || null, polarity: "up", periodLabel: `vs ${samePeriodLabel}` })} />
            <KpiCard index={1} label="Target achieved" value={achieved} format="pct" icon="badge" variant="gold" hint={t.target ? `${fmt(t.admAtTarget)} of ${fmt(t.target)}` : "No target set"} progress={achieved} />
          </div>
        </div>
        <HeroVisual title="Strength by brand" sub="Share of enrolled students" items={heroItems(v.strengthBrand, "students")} />
      </section>

      <ExecutiveBrief
        title="Admissions Executive Brief — 2-Minute Summary"
        subtitle={`Live enrollment velocity, target realization & retention synthesis for academic year ${periodShort}`}
        items={
          !hasData
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Records",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Reset
                      year, region, brand, or campus filters to inspect live
                      admissions records.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: growth >= 0 ? "green" : "amber",
                  badge: `${growth >= 0 ? "+" : ""}${growth.toFixed(0)}% YoY`,
                  text: (
                    <>
                      <b>Admissions Velocity:</b> Logged{" "}
                      <b>{fmt(t.admissions)}</b> new admissions{isCurrentYear && comparePrev > 0 ? <>; <b>{fmt(compareCur)}</b> of them in {doneLabel}</> : null}, against{" "}
                      <b>{fmt(comparePrev)}</b> in the {samePeriodLabel}
                      {comparePrev !== t.admissionsPrev ? ` (${fmt(t.admissionsPrev)} in the whole of last year)` : ""}
                      {topSource
                        ? `, led by ${topSource.name} (${fmt(topSource.value)} students)`
                        : ""}
                      .
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: `${fmt(t.strengthNow)} Enrolled`,
                  text: (
                    <>
                      <b>Network Standing & Capacity:</b> Active student
                      strength stands at <b>{fmt(t.strengthNow)}</b> (
                      <b>{t.utilisation.toFixed(0)}%</b> seats filled at the{" "}
                      {t.capCampuses} campuses with capacity data;
                      net growth{" "}
                      <b>
                        {t.net >= 0 ? `+${fmt(t.net)}` : fmt(t.net)}
                      </b>
                      ).
                    </>
                  ),
                },
                {
                  tone: behind.length > 0 ? "amber" : "green",
                  badge: `${behind.length} Campuses <70%`,
                  text: (
                    <>
                      <b>Target & SOS Watchlist:</b>{" "}
                      <b>{achieved.toFixed(0)}%</b> of target achieved across{" "}
                      <b>{withTarget.length}</b> targeted campuses, while{" "}
                      <b>{fmt(t.sos)}</b> students exited via SOS
                      {lostMost
                        ? ` (highest outflow at ${lostMost.campus}: ${fmt(lostMost.sos)} SOS)`
                        : ""}
                      .
                    </>
                  ),
                },
              ]
        }
      />

      <ForecastCard forecast={admissionsForecast} />

      <NextStepsBrief
        title="Admissions Next Steps"
        subtitle={`Priority campus target & retention interventions for ${periodShort}`}
        items={admissionsNextSteps}
        methodologyTip="Ranks targeted campuses furthest below 70% target achievement, highest SOS/transfer-out campuses, and top lead-source opportunities."
      />

      <FilterBar
        filters={[
          {
            key: "period",
            label: "Years",
            defaultValue: v.meta.period,
            options: v.options.period.map((p) => ({ value: p, label: p })),
            quickPresets: [
              ...(v.options.period[0]
                ? [{ label: "YTD", value: v.options.period[0], title: `Current Academic Year (${v.options.period[0]})` }]
                : []),
              ...(v.options.period[1]
                ? [{ label: "Prev Yr", value: v.options.period[1], title: `Previous Academic Year (${v.options.period[1]})` }]
                : []),
            ],
          },
          { key: "region", label: "Regions", options: v.options.region.map((r) => ({ value: r, label: REGION[r] ? `${REGION[r]} (${r})` : r })) },
          { key: "brand", label: "Brands", options: v.options.brand.map((b) => ({ value: b, label: b })) },
          { key: "campus", label: "Campuses", options: campusOpts.map((c) => ({ value: c.c, label: c.c })) },
        ]}
      />

      <div className="kpi-grid kpi-4">
        <KpiCard index={0} label="Current strength" value={t.strengthNow} icon="users" variant="featured" hint="All enrolled students (not admissions)" comparison={buildKpiComparison({ current: t.strengthNow, previous: prevClose?.strength ?? null, polarity: "up", periodLabel: prevClose ? `vs ${prevClose.month} month end` : undefined })} />
        <KpiCard index={1} label="Net growth" value={t.net} icon="chart" hint="Admissions + transfer in − SOS − transfer out" />
        <KpiCard index={2} label="Seats filled (campuses with capacity data)" value={t.utilisation} format="pct" icon="percent" hint={`${t.capCampuses} campuses counted · ${t.noCapCampuses} have no capacity record`} progress={t.utilisation} />
        <KpiCard index={3} label="Suspended" value={t.suspended} icon="bell" hint="This academic year" />
      </div>
      {t.noCapCampuses > 0 && (
        <DataNotice>
          <b>Seats filled</b> covers only the <b>{t.capCampuses}</b> campuses that have a capacity record. <b>{t.noCapCampuses}</b> campuses with students have no capacity record and are left out.
        </DataNotice>
      )}

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No admission or enrollment records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="Are admissions growing?" question={`Month by month, ${periodShort} vs the year before`}
            decision="Push campaigns in months that are behind last year.">
            <div className="grid-2 stretch-row">
              <Card className="fill" title="Admissions per month" sub="Green = this year · Grey = last year">
                <CompareBars data={v.trend} x="month" a="admissions" b="previous" aLabel={periodShort} bLabel="Year before" height={280} />
              </Card>
              <Card className="fill" title="What this means" sub="Read in 10 seconds">
                <div>
                  <Insight>This year: <b>{fmt(t.admissions)}</b> admissions. Compared: <b>{fmt(compareCur)}</b>{isCurrentYear ? ` in ${doneLabel}` : ""} vs <b>{fmt(comparePrev)}</b> in the {samePeriodLabel} ({growth >= 0 ? "+" : ""}{growth.toFixed(0)}%){comparePrev !== t.admissionsPrev ? <>. The whole of last year had <b>{fmt(t.admissionsPrev)}</b></> : null}.</Insight>
                  {busiestMonth && busiestMonth.admissions > 0 && <Insight>Busiest month: <b>{busiestMonth.month}</b> with <b>{fmt(busiestMonth.admissions)}</b> admissions.</Insight>}
                  {v.options.noDate > 0 && <Insight>Data check: <b>{fmt(v.options.noDate)}</b> admission records have no admission date, so they are not counted.</Insight>}
                  <Insight>Admissions per year since 2021:</Insight>
                  <Columns data={v.yearly} unit="Admissions" height={195} />
                </div>
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Are campuses on target?" question="Admissions vs target by campus"
            decision="Support campuses below 70% of target first.">
            <div className="grid-2 stretch-row">
              <Card className="fill" title="Target achievement" sub="Campuses with a target this year">
                <BarList searchable searchPlaceholder="Search campus target..." rows={withTarget.slice().sort((a, b) => b.admissions / b.target - a.admissions / a.target).map((c) => ({ label: c.campus, value: Math.round((c.admissions / c.target) * 100), title: `${fmt(c.admissions)} of ${fmt(c.target)}` }))} sortDesc />
                <p className="card-sub" style={{ marginTop: 8 }}>Value = % of target achieved</p>
              </Card>
              <Card className="fill" title="Key points & campuses needing support" sub="Targets & below-70% watchlist">
                <div>
                  {t.target > 0 ? (
                    <>
                      <Insight>Overall <b>{achieved.toFixed(0)}%</b> of the target is done ({fmt(t.admAtTarget)} of {fmt(t.target)}, campuses with a target).</Insight>
                      {best && <Insight>Best campus: <b>{best.campus}</b> at <b>{pct(best.admissions, best.target, 0)}</b>.</Insight>}
                      <Insight><b>{behind.length}</b> of {withTarget.length} campuses are below 70% of target.</Insight>
                      {behind.length > 0 && (
                        <div style={{ marginTop: 12 }}>
                          <div className="card-sub" style={{ fontWeight: 700, marginBottom: 6 }}>
                            Campuses below 70% target (% achieved)
                          </div>
                          <BarList
                            defaultLimit={5}
                            color={CHART[3]}
                            rows={behind
                              .slice()
                              .sort((a, b) => a.admissions / a.target - b.admissions / b.target)
                              .map((c) => ({
                                label: c.campus,
                                value: Math.round((c.admissions / c.target) * 100),
                                title: `${fmt(c.admissions)} of ${fmt(c.target)}`,
                              }))}
                          />
                        </div>
                      )}
                    </>
                  ) : <Insight>No targets are set for {periodShort} with these filters.</Insight>}
                </div>
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Who is leaving?" question="Students who left (SOS) and transfers"
            decision="Call parents at campuses with the most leavers.">
            <div className="grid-2">
              <Card title="Students who left per month" sub={`SOS in ${periodShort}`}>
                <AreaTrend data={v.trend} x="month" y="sos" unit="Left" />
              </Card>
              <Card title="Movement this year" sub="In vs out">
                <BarList rows={[
                  { label: "New admissions", value: t.admissions },
                  { label: "Transfer in", value: t.tin },
                  { label: "Left (SOS)", value: t.sos },
                  { label: "Transfer out", value: t.tout },
                ]} />
                {lostMost && <Insight>Most students lost: <b>{lostMost.campus}</b> ({fmt(lostMost.sos)} SOS, {fmt(lostMost.tout)} transfers out).</Insight>}
                <Insight><b>{fmt(t.leftAlready)}</b> of this year&apos;s new students have already left.</Insight>
              </Card>
            </div>
          </StorySection>

          <StorySection step={4} title="Where do new students come from?" question="Admission source and school level"
            decision="Spend more on the channels that bring students.">
            <div className="grid-2-even">
              <Card title="Admission source" sub="Top channels (Not Available hidden)">
                <BarList rows={v.source.filter((s) => s.name !== "Not Available").map((s) => ({ label: s.name, value: s.value }))} color={CHART[1]} sortDesc />
                {topSource && <Insight><b>{topSource.name}</b> brings the most students. <b>{pct(unknownSource, t.admissions, 0)}</b> have no source recorded.</Insight>}
              </Card>
              <Card title="Admissions by school level" sub="Academic tier">
                <Donut data={v.tier.slice(0, 6)} colors={[...CHART]} centerLabel="admissions" unit="Admissions" />
              </Card>
            </div>
          </StorySection>

          <StorySection step={5} title="How full are our campuses?" question="Enrolled students at month end and now"
            decision="Plan seats and staff where campuses are nearly full.">
            <div className="grid-2">
              <Card title="Students at month end" sub="Closing strength, last 12 months">
                <AreaTrend data={v.closing} x="month" y="strength" unit="Students" />
              </Card>
              <Card title="Current strength by level" sub="All enrolled students">
                <Columns data={v.strengthTier} unit="Students" />
              </Card>
            </div>
          </StorySection>

          <StorySection step={6} title="Campus details" question="All numbers per campus for the selected year">
            <Card title="Campus scorecard" sub="Sorted by admissions">
              <CampusTable rows={v.campuses} />
            </Card>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
