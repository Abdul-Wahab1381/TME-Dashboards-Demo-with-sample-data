import { DoorOpen, PhoneCall, Target } from "lucide-react";
import DashboardShell, { shortDate } from "@/components/shell/DashboardShell";
import { NoDataState } from "@/components/ui/DataStatusBadge";
import { ExecutiveBrief } from "@/components/ui/ExecutiveSummary";
import FilterBar from "@/components/ui/FilterBar";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import KpiCard from "@/components/ui/KpiCard";
import StorySection, { Card, Insight } from "@/components/ui/StorySection";
import BarList from "@/components/ui/BarList";
import HeroVisual from "@/components/edu/HeroVisual";
import { AreaTrend, CompareBars } from "@/components/charts/Charts";
import { getRegistrationView, monthName } from "@/lib/data/daily-registration";
import { computeSeasonalForecast, computeSeriesForecast } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";

export const metadata = { title: "Daily Registration · NSE BI" };

export default async function DailyRegistrationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const v = await getRegistrationView({ month: sp.month, region: sp.region, campus: sp.campus });
  const shell = { active: "/dashboards/daily-registration", area: "Student Dashboards", name: "Daily Registration" };
  if (!v) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const t = v.totals;
  const m = monthName(v.meta.month);
  const mIdx = v.options.month.indexOf(v.meta.month);
  const prevYm = mIdx >= 0 ? v.options.month[mIdx + 1] : undefined;
  const prev = prevYm
    ? await getRegistrationView({ month: prevYm, region: sp.region, campus: sp.campus })
    : null;
  const prevLabel = prevYm ? `vs ${monthName(prevYm)}` : "vs prev month";
  const prevTargetPct = prev ? pctNum(prev.totals.achieved, prev.totals.target) : null;
  // paid admissions = admissions system; walk-ins etc. = daily form filled by campuses
  const clean = v.camp;
  const conv = pctNum(t.paid, t.walkins);
  const overReport = v.camp.filter((c) => c.reportedPaid > c.paid * 1.5 && c.reportedPaid - c.paid >= 20).sort((a, b) => (b.reportedPaid - b.paid) - (a.reportedPaid - a.paid));
  const targetPct = pctNum(t.achieved, t.target);
  const bestCampus = v.camp[0];
  const bestConv = clean.filter((c) => c.walkins >= 10 && c.paid <= c.walkins).sort((a, b) => b.paid / b.walkins - a.paid / a.walkins)[0];
  const behind = v.latest.filter((c) => c.achieved + c.remaining > 0 && c.achieved / (c.achieved + c.remaining) < 0.7);
  const campusOpts = v.options.campus.filter((c) => !sp.region || c.r === sp.region);
  const hasData = t.walkins + t.calls + t.paid > 0;
  const activeMonthly = v.monthly.filter((row) => row.paid > 0);
  const regPoints =
    activeMonthly.length >= 2
      ? activeMonthly.map((row) => ({ label: row.month, value: row.paid }))
      : v.daily.map((row) => ({ label: row.day, value: row.walkins }));
  // Paid admissions are seasonal (Aug peak): project next month from last year's same month x this
  // year's pace, not a straight line (which predicted a 25% drop right after the peak).
  const monthsSeen = v.monthly.map((r) => r.ym).filter((ym) => (v.paidByYm[ym] ?? 0) > 0);
  const nowYm = new Date().toISOString().slice(0, 7);
  const lastYm = monthsSeen[monthsSeen.length - 1];
  const shiftYm = (ym: string, k: number) => { const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + k, 1)); return d.toISOString().slice(0, 7); };
  const seasonalYms = lastYm ? [...monthsSeen, shiftYm(lastYm, 1)] : [];
  const regForecast = monthsSeen.length >= 2
    ? computeSeasonalForecast({
        labels: seasonalYms.map((ym) => monthName(ym)),
        current: seasonalYms.map((ym) => v.paidByYm[ym] ?? 0),
        previous: seasonalYms.map((ym) => v.paidByYm[shiftYm(ym, -12)] ?? 0),
        runningIndex: seasonalYms.indexOf(nowYm),
        metricName: "Monthly paid admissions",
        higherIsBetter: true,
      })
    : computeSeriesForecast({
        points: regPoints,
        metricName: "Daily Walk-Ins",
        unitType: "count",
        higherIsBetter: true,
        nextPeriodLabel: "Next Day",
      });

  const laggingConv = clean
    .filter((c) => c.walkins >= 10)
    .sort((a, b) => a.paid / a.walkins - b.paid / b.walkins)[0];
  const laggingTarget = [...behind].sort(
    (a, b) => a.achieved / (a.achieved + a.remaining) - b.achieved / (b.achieved + b.remaining),
  )[0];
  const regNextSteps: NextStepItem[] = !hasData
    ? []
    : [
        ...(laggingConv
          ? [{
              priority: "High" as const,
              action: `Audit walk-in conversion at ${laggingConv.name}`,
              detail: `Lowest walk-in-to-paid conversion among active campuses (${fmt(laggingConv.paid)} paid from ${fmt(laggingConv.walkins)} walk-ins; network avg ${conv.toFixed(0)}%).`,
              metricTag: `${pct(laggingConv.paid, laggingConv.walkins, 0)} conv`,
            }]
          : []),
        ...(laggingTarget
          ? [{
              priority: "Medium" as const,
              action: `Accelerate target closure at ${laggingTarget.name}`,
              detail: `${behind.length} campuses remain below 70% target (${fmt(laggingTarget.remaining)} seats left at ${laggingTarget.name}; ${fmt(t.remaining)} open network-wide).`,
              metricTag: `${fmt(laggingTarget.remaining)} open`,
            }]
          : []),
        ...(overReport[0]
          ? [{
              priority: "Watch" as const,
              action: `Reconcile manual form reporting at ${overReport[0].name}`,
              detail: `Reported ${fmt(overReport[0].reportedPaid)} paid on daily form vs ${fmt(overReport[0].paid)} confirmed in the admissions system.`,
              metricTag: `${fmt(overReport[0].reportedPaid - overReport[0].paid)} gap`,
            }]
          : bestConv
            ? [{
                priority: "Watch" as const,
                action: `Replicate front-desk playbook from ${bestConv.name}`,
                detail: `Top converting campus in ${m} at ${pct(bestConv.paid, bestConv.walkins, 0)} (${fmt(bestConv.paid)} paid from ${fmt(bestConv.walkins)} walk-ins).`,
                metricTag: `${pct(bestConv.paid, bestConv.walkins, 0)} conv`,
              }]
            : []),
      ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Student · Daily Registration {m}</div>
          <h1>Daily registration</h1>
          <p className="hero-lead"><b>{fmt(t.walkins)}</b> families walked in and <b>{fmt(t.paid)}</b> paid for admission in {m}.</p>
          <div className="hero-tags">
            <span className="hero-tag"><PhoneCall size={15} /> <b>{fmt(t.calls)}</b> calls made</span>
            <span className="hero-tag"><DoorOpen size={15} /> <b>{conv.toFixed(0)}%</b> walk-ins became paid</span>
            <span className="hero-tag warn"><Target size={15} /> <b>{fmt(t.remaining)}</b> seats left to target</span>
          </div>
          <div className="hero-kpis">
            <KpiCard
              index={0}
              label="Paid admissions"
              value={t.paid}
              icon="cap"
              hint={`In ${m} (admissions system)`}
              comparison={buildKpiComparison({
                current: t.paid,
                previous: prev?.totals.paid,
                polarity: "higher-is-better",
                label: prevLabel,
                prevDisplay: prev ? fmt(prev.totals.paid) : undefined,
              })}
            />
            <KpiCard
              index={1}
              label="Target achieved"
              value={targetPct}
              format="pct"
              icon="badge"
              variant="gold"
              hint={`${fmt(t.achieved)} of ${fmt(t.target)} (latest report)`}
              progress={targetPct}
              comparison={buildKpiComparison({
                current: targetPct,
                previous: prevTargetPct ?? 100,
                mode: "pts",
                polarity: "higher-is-better",
                label: prevTargetPct !== null ? prevLabel : "vs 100% target",
              })}
            />
          </div>
        </div>
        <HeroVisual title="Admission journey" sub={`Steps in ${m}`} items={heroItems(v.funnel.slice(2), "families")} />
      </section>

      <ExecutiveBrief
        title="Daily Registration Executive Brief — 2-Minute Summary"
        subtitle={`Live inquiry funnel, walk-in conversion & campus target standing for ${m}`}
        items={
          !hasData
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Records",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Reset
                      month, region, or campus filters to inspect daily
                      registration records.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: "green",
                  badge: `${conv.toFixed(0)}% Conversion`,
                  text: (
                    <>
                      <b>Funnel Conversion:</b> <b>{fmt(t.walkins)}</b> walk-ins
                      and <b>{fmt(t.tours)}</b> campus tours converted into{" "}
                      <b>{fmt(t.paid)}</b> paid admissions
                      {bestCampus
                        ? `, led by ${bestCampus.name} (${fmt(bestCampus.paid)} paid)`
                        : ""}
                      .
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: `${targetPct.toFixed(0)}% Target Met`,
                  text: (
                    <>
                      <b>Target Standing:</b> <b>{fmt(t.achieved)}</b> of{" "}
                      <b>{fmt(t.target)}</b> target seats achieved across
                      reporting campuses, with <b>{fmt(t.bills)}</b> admission
                      bills generated.
                    </>
                  ),
                },
                {
                  tone: behind.length > 0 ? "amber" : "green",
                  badge: `${fmt(t.remaining)} Seats Open`,
                  text: (
                    <>
                      <b>Target Gap & Watchlist:</b>{" "}
                      <b>{behind.length}</b> campuses are below 70% of target
                      with <b>{fmt(t.remaining)}</b> seats still remaining to
                      close.
                    </>
                  ),
                },
              ]
        }
      />

      <ForecastCard forecast={regForecast} />

      <NextStepsBrief
        title="Daily Registration Next Steps"
        subtitle={`Immediate funnel conversion & campus target actions for ${m}`}
        items={regNextSteps}
        methodologyTip="Flags campuses with the lowest walk-in-to-paid conversion (min. 10 walk-ins), largest remaining target gaps below 70%, and form-vs-system reporting discrepancies."
      />

      <FilterBar filters={[
        {
          key: "month",
          label: "Months",
          defaultValue: v.meta.defaultMonth,
          options: v.options.month.map((x) => ({ value: x, label: monthName(x) })),
          quickPresets: [
            ...(v.options.month[0]
              ? [{ label: "MTD", value: v.options.month[0], title: `Latest Month (${monthName(v.options.month[0])})` }]
              : []),
            ...(v.options.month[1]
              ? [{ label: "Prev Mo", value: v.options.month[1], title: `Previous Month (${monthName(v.options.month[1])})` }]
              : []),
          ],
        },
        { key: "region", label: "Regions", options: v.options.region.map((r) => ({ value: r, label: r })) },
        { key: "campus", label: "Campuses", options: campusOpts.map((c) => ({ value: c.c, label: c.c })) },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="Walk-ins"
          value={t.walkins}
          icon="users"
          variant="featured"
          hint="Families who visited"
          comparison={buildKpiComparison({
            current: t.walkins,
            previous: prev?.totals.walkins,
            polarity: "higher-is-better",
            label: prevLabel,
            prevDisplay: prev ? fmt(prev.totals.walkins) : undefined,
          })}
        />
        <KpiCard
          index={1}
          label="Campus tours"
          value={t.tours}
          icon="student"
          hint={`${pct(t.tours, t.walkins, 0)} of walk-ins`}
          comparison={buildKpiComparison({
            current: t.tours,
            previous: prev?.totals.tours,
            polarity: "higher-is-better",
            label: prevLabel,
            prevDisplay: prev ? fmt(prev.totals.tours) : undefined,
          })}
        />
        <KpiCard
          index={2}
          label="Assessments"
          value={t.assessments}
          icon="book"
          hint="Entry tests taken"
          comparison={buildKpiComparison({
            current: t.assessments,
            previous: prev?.totals.assessments,
            polarity: "higher-is-better",
            label: prevLabel,
            prevDisplay: prev ? fmt(prev.totals.assessments) : undefined,
          })}
        />
        <KpiCard
          index={3}
          label="Students who left"
          value={t.sos}
          icon="bell"
          hint={`SOS (system) · ${fmt(t.tout)} transfer out`}
          comparison={buildKpiComparison({
            current: t.sos,
            previous: prev?.totals.sos,
            polarity: "lower-is-better",
            label: prevLabel,
            prevDisplay: prev ? fmt(prev.totals.sos) : undefined,
          })}
        />
      </div>

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No daily registration records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="Where do families drop off?" question={`From first call to paid admission, ${m}`} decision="Fix the step with the biggest drop.">
            <div className="grid-2 stretch-row">
              <Card className="fill" title="Admission journey" sub="Each step of the funnel">
                <BarList rows={v.funnel.map((f) => ({ label: f.name, value: f.value }))} />
              </Card>
              <Card className="fill" title="What this means" sub="Read in 10 seconds">
                <div>
                  <Insight><b>{conv.toFixed(0)}%</b> conversion: {fmt(t.paid)} admissions vs {fmt(t.walkins)} walk-ins.</Insight>
                  <Insight><b>{pct(t.appointments, t.calls, 0)}</b> of calls turned into an appointment.</Insight>
                  <Insight><b>{fmt(t.bills)}</b> bills generated, <b>{fmt(t.paid)}</b> paid.</Insight>
                </div>
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Is interest growing?" question="Walk-ins and paid admissions" decision="Plan open days in the slowest weeks.">
            <div className="grid-2-even">
              <Card title={`Walk-ins each day, ${m}`} sub="Families visiting">
                <AreaTrend data={v.daily} x="day" y="walkins" unit="Walk-ins" />
              </Card>
              <Card title="Month by month" sub="Green = admissions (system) · Grey = walk-ins (form)">
                <CompareBars data={v.monthly} x="month" a="paid" b="walkins" aLabel="Paid admissions" bLabel="Walk-ins" />
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Which campuses convert best?" question={`Paid admissions by campus, ${m}`} decision="Copy what top campuses do.">
            <div className="grid-2-even">
              <Card title="Top campuses by paid admissions" sub="Paid admissions ranking">
                <BarList searchable searchPlaceholder="Search campus..." rows={clean.map((c) => ({ label: c.name, value: c.paid, title: `${c.walkins} walk-ins · ${c.tours} tours` }))} sortDesc />
                {bestCampus && <Insight><b>{bestCampus.name}</b> had the most paid admissions ({fmt(bestCampus.paid)}).</Insight>}
              </Card>
              <Card title="Walk-in to paid conversion" sub="Campuses with 10+ walk-ins">
                <BarList searchable searchPlaceholder="Search campus..." rows={clean.filter((c) => c.walkins >= 10 && c.paid <= c.walkins).sort((a, b) => b.paid / b.walkins - a.paid / a.walkins).map((c) => ({ label: c.name, value: Math.round((c.paid / c.walkins) * 100), title: `${c.paid} of ${c.walkins}` }))} color={CHART[1]} sortDesc />
                {bestConv && <Insight>Best conversion: <b>{bestConv.name}</b> ({pct(bestConv.paid, bestConv.walkins, 0)}).</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={4} title="Are campuses on target?" question="Each campus's latest report" decision="Support campuses below 70% of target.">
            <div className="grid-2 stretch-row">
              <Card className="fill" title="Target achieved by campus" sub="% of target (latest report of each campus)">
                <BarList searchable searchPlaceholder="Search campus..." rows={v.latest.filter((c) => c.achieved + c.remaining > 0).map((c) => ({ label: c.name, value: Math.round(pctNum(c.achieved, c.achieved + c.remaining)), title: `${fmt(c.achieved)} achieved · ${fmt(c.remaining)} left · report ${c.last}` }))} sortDesc />
              </Card>
              <Card className="fill" title="Key points & largest remaining target gaps" sub="Targets & remaining seats">
                <div>
                  <Insight>All campuses together: <b>{targetPct.toFixed(0)}%</b> of target achieved.</Insight>
                  <Insight><b>{behind.length}</b> campuses are below 70% of target.</Insight>
                  <Insight>Transfers this month (system): <b>{fmt(t.tin)}</b> in, <b>{fmt(t.tout)}</b> out.</Insight>
                  {t.reportedPaid > t.paid * 1.2 && <Insight>Data check: campuses typed <b>{fmt(t.reportedPaid)}</b> paid admissions in the daily form, but the admissions system has <b>{fmt(t.paid)}</b>.{overReport[0] ? <> Biggest gap: <b>{overReport[0].name}</b> ({fmt(overReport[0].reportedPaid)} typed vs {fmt(overReport[0].paid)}).</> : null}</Insight>}
                  {behind.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div className="card-sub" style={{ fontWeight: 700, marginBottom: 6 }}>
                        Largest remaining target seat gaps
                      </div>
                      <BarList
                        defaultLimit={5}
                        color={CHART[3]}
                        rows={behind
                          .slice()
                          .sort((a, b) => b.remaining - a.remaining)
                          .map((c) => ({
                            label: c.name,
                            value: c.remaining,
                            title: `${fmt(c.remaining)} seats left · ${fmt(c.achieved)} achieved`,
                          }))}
                      />
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
