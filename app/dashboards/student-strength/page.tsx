import { Armchair, School, TrendingDown, TrendingUp } from "lucide-react";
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
import { AreaTrend, Donut } from "@/components/charts/Charts";
import { getStrengthView } from "@/lib/data/student-strength";
import { completeMonths, computeSeasonalForecast, computeSeriesForecast } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";
import { StrengthTable } from "./Tables";

export const metadata = { title: "Student Strength · NSE BI" };

const signed = (v: number) => `${v >= 0 ? "+" : "−"}${fmt(Math.abs(v))}`;

export default async function StudentStrengthPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const v = await getStrengthView({ region: sp.region, brand: sp.brand, province: sp.province, campus: sp.campus, tier: sp.tier, cls: sp.cls });
  const shell = { active: "/dashboards/student-strength", area: "Student Dashboards", name: "Student Strength" };
  if (!v) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const t = v.totals;
  const hasData = t.strength > 0;
  const VS = `vs ${shortDate(v.meta.prevDate) ?? "30 days ago"}`;
  const change = t.strength - t.before;
  const showSeats = t.capCampuses > 0;
  const fill = pctNum(t.strengthWithCap, t.capacity);
  const withCap = v.campuses.filter((c) => c.capacity > 0).map((c) => ({ ...c, fill: pctNum(c.strength, c.capacity) })).sort((a, b) => b.fill - a.fill);
  const free = showSeats ? withCap.reduce((a, c) => a + Math.max(0, c.capacity - c.strength), 0) : 0;
  const fullest = withCap[0];
  const emptiest = withCap[withCap.length - 1];
  const moves = v.campuses.filter((c) => c.before > 0).map((c) => ({ ...c, change: c.strength - c.before })).sort((a, b) => a.change - b.change);
  const biggestLoss = moves[0] && moves[0].change < 0 ? moves[0] : undefined;
  const biggestGain = moves.length && moves[moves.length - 1].change > 0 ? moves[moves.length - 1] : undefined;
  const topCampus = v.campuses[0];
  const topBrand = v.byBrand[0];
  const topTier = v.byTier.find((x) => x.name !== "Not Applicable" && x.name !== "Unknown");
  const topClass = v.byClass[0];
  const campusOpts = v.options.campus.filter((c) => (!sp.region || c.r === sp.region) && (!sp.brand || c.b === sp.brand) && (!sp.province || c.p === sp.province));
  const peak = [...v.closing].sort((a, b) => b.strength - a.strength)[0];

  // Strength jumps every August, so a straight line misleads (30,186 projected while students were falling).
  // Project from the same month last year; until the sample data holds 13 complete months, say why there is none.
  const ends = completeMonths(v.closing.map((c) => ({ label: c.month, value: c.strength })));
  const k = ends.length;
  const forecast = k >= 13
    ? computeSeasonalForecast({
        labels: [ends[k - 1].label, "Next month end"],
        current: [ends[k - 1].value, 0],
        previous: [ends[k - 13].value, ends[k - 12].value],
        runningIndex: -1,
        metricName: "Students at month end",
        higherIsBetter: true,
      })
    : computeSeriesForecast({
        points: [],
        metricName: "Students at month end",
        unitType: "count",
        higherIsBetter: true,
        unavailableReason: `No forecast yet: strength changes with the school year and sample data has ${k} complete months, so there is no same month last year to project from.`,
      });

  const nextSteps: NextStepItem[] = !hasData ? [] : [
    ...(biggestLoss ? [{
      priority: "High" as const,
      action: `Call parents of leavers at ${biggestLoss.campus}`,
      detail: `Biggest drop in about 30 days: ${fmt(biggestLoss.before)} to ${fmt(biggestLoss.strength)} students.`,
      metricTag: signed(biggestLoss.change),
    }] : []),
    ...(showSeats && emptiest && emptiest.fill < 70 ? [{
      priority: "Medium" as const,
      action: `Fill open seats at ${emptiest.campus}`,
      detail: `Lowest seats filled: ${fmt(emptiest.strength)} students for ${fmt(emptiest.capacity)} seats.`,
      metricTag: `${emptiest.fill.toFixed(0)}% full`,
    }] : []),
    ...(t.overCap > 0 && fullest ? [{
      priority: "Medium" as const,
      action: `Check space at ${fmt(t.overCap)} ${t.overCap === 1 ? "campus" : "campuses"} above capacity`,
      detail: `${fullest.campus} is the fullest: ${fmt(fullest.strength)} students for ${fmt(fullest.capacity)} recorded seats.`,
      metricTag: `${fullest.fill.toFixed(0)}% full`,
    }] : []),
    ...(t.noCapCampuses > 0 ? [{
      priority: "Watch" as const,
      action: `Record seat capacity for ${fmt(t.noCapCampuses)} campuses`,
      detail: "They have students but no capacity record, so they are left out of seats filled.",
      metricTag: `${fmt(t.noCapCampuses)} missing`,
    }] : []),
  ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Student · Strength</div>
          <h1>Student strength</h1>
          <p className="hero-lead"><b>{fmt(t.strength)}</b> students are enrolled in <b>{fmt(t.campuses)}</b> {t.campuses === 1 ? "campus" : "campuses"}, <b>{signed(change)}</b> since {shortDate(v.meta.prevDate)}.</p>
          <div className="hero-tags">
            <span className="hero-tag"><School size={15} /> <b>{fmt(t.classes)}</b> classes</span>
            {showSeats && <span className="hero-tag"><Armchair size={15} /> <b>{fill.toFixed(0)}%</b> of recorded seats filled</span>}
            {biggestLoss && <span className="hero-tag warn"><TrendingDown size={15} /> <b>{signed(biggestLoss.change)}</b> {biggestLoss.campus}</span>}
            {!biggestLoss && biggestGain && <span className="hero-tag"><TrendingUp size={15} /> <b>{signed(biggestGain.change)}</b> {biggestGain.campus}</span>}
          </div>
          <div className="hero-kpis">
            <KpiCard index={0} label="Students now" value={t.strength} icon="users" hint={`On ${shortDate(v.meta.dataTill)}`}
              comparison={buildKpiComparison({ current: t.strength, previous: t.before || null, polarity: "up", periodLabel: VS, prevDisplay: t.before ? fmt(t.before) : undefined })} />
            <KpiCard index={1} label="Change in 30 days" value={change} icon="chart" variant="gold" hint={VS} />
          </div>
        </div>
        <HeroVisual title="Students by brand" sub="Share of students" items={heroItems(v.byBrand.map((b) => ({ name: b.name, value: b.value })), "students")} />
      </section>

      {t.noCapCampuses > 0 && showSeats && (
        <DataNotice tone="info">
          <b>Seats filled</b> covers only the <b>{fmt(t.capCampuses)}</b> campuses that have a capacity record. <b>{fmt(t.noCapCampuses)}</b> campuses with students have none and are left out.
        </DataNotice>
      )}
      {v.meta.levelFilter && (
        <DataNotice tone="info">A level or class filter is on, so seats filled and the day-by-day chart are hidden: capacity and daily counts are only recorded per campus.</DataNotice>
      )}

      <ExecutiveBrief
        title="Student Strength Executive Brief — 2-Minute Summary"
        subtitle="Enrolled students, change in 30 days and seat use"
        items={!hasData ? [{ tone: "amber", badge: "0 Students", text: <><b>No data available for the selected criteria:</b> reset the filters.</> }] : [
          { tone: change >= 0 ? "green" : "amber", badge: `${signed(change)} in 30 days`, text: <><b>Strength:</b> <b>{fmt(t.strength)}</b> students now, against <b>{fmt(t.before)}</b> on {shortDate(v.meta.prevDate)}{peak ? <>. Highest month end: <b>{peak.month}</b> ({fmt(peak.strength)})</> : null}.</> },
          { tone: "blue", badge: topBrand ? topBrand.name : "Brand mix", text: <><b>Where they study:</b> {topBrand ? <><b>{topBrand.name}</b> has <b>{pct(topBrand.value, t.strength, 0)}</b> of students</> : null}{topCampus ? <>; the largest campus is <b>{topCampus.campus}</b> ({fmt(topCampus.strength)})</> : null}.</> },
          { tone: t.overCap > 0 ? "amber" : "green", badge: showSeats ? `${fill.toFixed(0)}% Seats Filled` : "Seats", text: showSeats ? <><b>Seats:</b> <b>{fmt(t.strengthWithCap)}</b> students for <b>{fmt(t.capacity)}</b> recorded seats; <b>{fmt(t.overCap)}</b> campuses are above capacity.</> : <><b>Seats:</b> not available for this selection.</> },
        ]}
      />

      <ForecastCard forecast={forecast} />

      <NextStepsBrief title="Student Strength Next Steps" subtitle="Campuses losing students, open seats & missing capacity records" items={nextSteps}
        methodologyTip="Compares each campus with the upload about 30 days before, and students with recorded capacity." />

      <FilterBar filters={[
        { key: "region", label: "Regions", options: v.options.region.map((x) => ({ value: x, label: x })) },
        { key: "brand", label: "Brands", options: v.options.brand.map((x) => ({ value: x, label: x })) },
        { key: "province", label: "Provinces", options: v.options.province.map((x) => ({ value: x, label: x })) },
        { key: "campus", label: "Campuses", options: campusOpts.map((c) => ({ value: c.c, label: c.c })) },
        { key: "tier", label: "Levels", options: v.options.tier.map((x) => ({ value: x, label: x })) },
        { key: "cls", label: "Classes", options: v.options.cls.map((x) => ({ value: x, label: x })) },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard index={0} label="Seats filled (with capacity)" value={showSeats ? fill : 0} format="pct" icon="percent" variant="featured" hint={showSeats ? `${fmt(t.capCampuses)} campuses · ${fmt(t.strengthWithCap)} of ${fmt(t.capacity)} seats` : "Not available for this selection"} progress={showSeats ? fill : undefined} />
        <KpiCard index={1} label="Free seats" value={free} icon="book" hint={showSeats ? "At campuses below capacity" : "Not available for this selection"} />
        <KpiCard index={2} label="Campuses over capacity" value={t.overCap} icon="bell" hint={showSeats ? `Of ${fmt(t.capCampuses)} with a capacity record` : "Not available for this selection"} />
        <KpiCard index={3} label="Non-confirmed students" value={t.nonConfirmed} icon="badge" hint="Included in the total, as in Looker" />
      </div>

      {!hasData ? (
        <div style={{ marginTop: 16 }}><NoDataState message="No Data Available" subtext="No students match the selected filters in sample data." /></div>
      ) : (
        <>
          <StorySection step={1} title="Is strength growing?" question="Students at month end and day by day" decision="Act in the months where students drop.">
            <div className="grid-2-even">
              <Card title="Students at each month end" sub="Last upload of every month"><AreaTrend data={v.closing} x="month" y="strength" unit="Students" /></Card>
              {v.daily.length > 0 ? (
                <Card title="Students day by day" sub="Last 60 days"><AreaTrend data={v.daily} x="day" y="strength" unit="Students" /></Card>
              ) : (
                <Card title="What this means" sub="Read in 10 seconds"><Insight><b>{fmt(t.strength)}</b> students match this level or class filter.</Insight></Card>
              )}
            </div>
          </StorySection>

          <StorySection step={2} title="Where are our students?" question="By brand, region and province" decision="Support regions that are losing students.">
            <div className="grid-2-even">
              <Card title="Students by brand" sub="Latest day"><BarList rows={v.byBrand.map((b) => ({ label: b.name, value: b.value, title: `${signed(b.value - b.before)} in 30 days` }))} /></Card>
              <Card title="Students by region" sub="Latest day">
                <Donut data={v.byRegion.map((r) => ({ name: r.name, value: r.value }))} colors={[CHART[0], CHART[1], CHART[2], CHART[3]]} centerLabel="students" unit="Students" />
                {v.byRegion.map((r) => <Insight key={r.name}><b>{r.name}</b>: {fmt(r.value)} students ({signed(r.value - r.before)} in 30 days).</Insight>)}
              </Card>
            </div>
            <div style={{ marginTop: 16 }}>
              <Card title="Students by province" sub="Latest day"><BarList rows={v.byProvince.map((b) => ({ label: b.name, value: b.value, title: `${signed(b.value - b.before)} in 30 days` }))} color={CHART[1]} /></Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Which levels and classes?" question="Students per academic level and class" decision="Plan teachers and sections for the biggest classes.">
            <div className="grid-2-even">
              <Card title="Students by level" sub="Academic tier">
                <BarList rows={v.byTier.map((b) => ({ label: b.name, value: b.value, title: `${signed(b.value - b.before)} in 30 days` }))} color={CHART[2]} />
                {topTier && <Insight><b>{topTier.name}</b> is the largest named level ({fmt(topTier.value)}).</Insight>}
              </Card>
              <Card title="Students by class" sub={`Top 15 of ${fmt(v.byClass.length)} classes`}>
                <BarList searchable searchPlaceholder="Search class..." rows={v.byClass.slice(0, 15).map((b) => ({ label: b.name, value: b.value }))} />
                {topClass && <Insight><b>{topClass.name}</b> has the most students ({fmt(topClass.value)}).</Insight>}
              </Card>
            </div>
          </StorySection>

          {showSeats && (
            <StorySection step={4} title="How full are our campuses?" question="Students against recorded seats" decision="Open sections where campuses are full; market where seats are empty.">
              <div className="grid-2-even">
                <Card title="How full each campus is" sub="Value = % of seats filled">
                  <BarList searchable searchPlaceholder="Search campus..." rows={withCap.map((c) => ({ label: c.campus, value: Math.round(c.fill), title: `${fmt(c.strength)} of ${fmt(c.capacity)}` }))} color={CHART[1]} />
                </Card>
                <Card title="What this means" sub="Read in 10 seconds">
                  {fullest && <Insight>Fullest: <b>{fullest.campus}</b> ({fullest.fill.toFixed(0)}%).</Insight>}
                  {emptiest && <Insight>Most empty: <b>{emptiest.campus}</b> ({emptiest.fill.toFixed(0)}%).</Insight>}
                  <Insight><b>{fmt(free)}</b> seats are free at campuses below capacity.</Insight>
                  {biggestGain && <Insight>Biggest gain in 30 days: <b>{biggestGain.campus}</b> ({signed(biggestGain.change)}).</Insight>}
                  {biggestLoss && <Insight>Biggest drop in 30 days: <b>{biggestLoss.campus}</b> ({signed(biggestLoss.change)}).</Insight>}
                </Card>
              </div>
            </StorySection>
          )}

          <StorySection step={showSeats ? 5 : 4} title="Campus details" question="Every campus in the selection" decision="Review campuses with the biggest drop first.">
            <Card title="Campus strength table" sub="Sorted by students">
              <StrengthTable rows={v.campuses} showSeats={showSeats} />
            </Card>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
