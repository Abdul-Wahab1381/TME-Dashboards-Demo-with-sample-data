import { CalendarCheck, UserX, AlarmClock } from "lucide-react";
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
import { AreaTrend, Columns } from "@/components/charts/Charts";
import { getPresenceView } from "@/lib/data/student-presence";
import { computeSeriesForecast } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";

export const metadata = { title: "Student Presence & Inactivity · NSE BI" };

export default async function StudentPresencePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const v = await getPresenceView({ branch: sp.branch, cls: sp.cls });
  const shell = { active: "/dashboards/student-presence", area: "Student Dashboards", name: "Presence & Inactivity" };
  if (!v) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const t = v.totals;
  const marked = t.present + t.absent;
  const rate = pctNum(t.present, marked);
  const day = shortDate(v.meta.day) ?? "last school day";
  const lowBranch = v.ydayBranch[0];
  const topStreakBranch = v.streakBranch[0];
  const topClass = v.streakClass[0];
  const avg30 = v.trend.length ? v.trend.reduce((a, r) => a + r.rate, 0) / v.trend.length : 0;
  const prevTrend = v.trend[v.trend.length - 2] ?? null;
  const prevDayRate = prevTrend ? prevTrend.rate : (avg30 > 0 ? avg30 : null);
  const currAbsentRate = marked > 0 ? pctNum(t.absent, marked) : null;
  const prevAbsentRate = prevDayRate !== null ? Math.max(0, 100 - prevDayRate) : null;
  const prevDayLabel = prevTrend ? `vs ${prevTrend.day}` : "vs 30d avg";
  const last7 = v.trend.slice(-7);
  const prior23 = v.trend.slice(0, -7);
  const last7Avg =
    last7.length > 0 ? last7.reduce((a, r) => a + r.rate, 0) / last7.length : null;
  const priorAvg =
    prior23.length > 0 ? prior23.reduce((a, r) => a + r.rate, 0) / prior23.length : null;
  const hasData = marked > 0 || t.inactive > 0;
  const presenceForecast = computeSeriesForecast({
    points: v.trend.map((r) => ({ label: r.day, value: r.rate })),
    metricName: "Daily Student Presence Rate",
    unitType: "percent",
    higherIsBetter: true,
    nextPeriodLabel: "Next School Day",
  });

  const presenceNextSteps: NextStepItem[] = !hasData
    ? []
    : [
        ...(t.longInactive > 0
          ? [{
              priority: "High" as const,
              action: `Initiate SOS-prevention parent calls for ${fmt(t.longInactive)} students away 11+ days`,
              detail: `${pct(t.longInactive, t.inactive, 0)} of all ${fmt(t.inactive)} inactive students have missed 11+ consecutive school days${topStreakBranch ? `, led by ${topStreakBranch.name} (${fmt(topStreakBranch.value)} inactive)` : ""}.`,
              metricTag: `${fmt(t.longInactive)} high-risk`,
            }]
          : []),
        ...(lowBranch
          ? [{
              priority: (lowBranch.rate < 75 ? "High" : "Medium") as "High" | "Medium",
              action: `Follow up with ${lowBranch.name} on low daily attendance`,
              detail: `Lowest marked attendance on ${day} at ${lowBranch.rate}% (${fmt(lowBranch.absent)} absent vs ${rate.toFixed(1)}% network average).`,
              metricTag: `${lowBranch.rate}% present`,
            }]
          : []),
        ...(topClass
          ? [{
              priority: "Watch" as const,
              action: `Review attendance roster for ${topClass.name} cohort`,
              detail: `${topClass.name} has the highest concentration of 3+ day absence streaks (${fmt(topClass.value)} students) across the current selection.`,
              metricTag: `${fmt(topClass.value)} inactive`,
            }]
          : []),
      ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Student · Presence & Inactivity</div>
          <h1>Student presence</h1>
          <p className="hero-lead"><b>{rate.toFixed(1)}%</b> of students were present on {day}. <b>{fmt(t.inactive)}</b> students are missing school 3+ days in a row.</p>
          <div className="hero-tags">
            <span className="hero-tag"><CalendarCheck size={15} /> <b>{fmt(t.present)}</b> present</span>
            <span className="hero-tag"><AlarmClock size={15} /> <b>{avg30.toFixed(1)}%</b> avg last 30 days</span>
            <span className="hero-tag warn"><UserX size={15} /> <b>{fmt(t.longInactive)}</b> away 11+ days</span>
          </div>
          <div className="hero-kpis">
            <KpiCard
              index={0}
              label="Inactive students"
              value={t.inactive}
              icon="bell"
              hint="Not present 3+ school days in a row"
              comparison={buildKpiComparison({
                current: t.inactive,
                previous: v.inactiveWeekAgo || null,
                polarity: "down",
                periodLabel: "vs 7 days ago",
              })}
            />
            <KpiCard
              index={1}
              label="Present yesterday"
              value={rate}
              format="pct"
              icon="badge"
              variant="gold"
              hint={`${fmt(t.present)} of ${fmt(marked)} marked`}
              progress={rate}
              comparison={buildKpiComparison({
                current: rate,
                previous: prevDayRate,
                polarity: "up",
                periodLabel: prevDayLabel,
                unit: "pct",
              })}
            />
          </div>
        </div>
        <HeroVisual title="Inactivity streaks" sub="Students by days away" items={heroItems(v.buckets.filter((b) => b.value > 0), "students", 6)} />
      </section>

      <ExecutiveBrief
        title="Student Presence & Inactivity Executive Brief — 2-Minute Summary"
        subtitle={`Live daily student attendance & consecutive absence streak audit as of ${day}`}
        items={
          !hasData
            ? [
              {
                tone: "amber",
                badge: "0 Matching Records",
                text: (
                  <>
                    <b>No data available for the selected criteria:</b> Reset
                    branch or class filters to inspect live student presence
                    records.
                  </>
                ),
              },
            ]
            : [
              {
                tone: rate >= 80 ? "green" : "amber",
                badge: `${rate.toFixed(1)}% Present`,
                text: (
                  <>
                    <b>Daily Attendance Pulse:</b> <b>{fmt(t.present)}</b> of{" "}
                    <b>{fmt(marked)}</b> marked students were present on {day}{" "}
                    (30-day rolling average: <b>{avg30.toFixed(1)}%</b>).
                  </>
                ),
              },
              {
                tone: "blue",
                badge: `${fmt(t.inactive)} Away 3+ Days`,
                text: (
                  <>
                    <b>Inactivity Standing:</b> <b>{fmt(t.inactive)}</b>{" "}
                    students have missed 3+ consecutive school days
                    {topStreakBranch
                      ? `, concentrated at ${topStreakBranch.name} (${fmt(topStreakBranch.value)} students)`
                      : ""}
                    .
                  </>
                ),
              },
              {
                tone: t.longInactive > 0 ? "red" : "green",
                badge: `${fmt(t.longInactive)} Away 11+ Days`,
                text: (
                  <>
                    <b>SOS Dropout Risk Watchlist:</b>{" "}
                    <b>{fmt(t.longInactive)}</b> students are absent 11+
                    consecutive days ({pct(t.longInactive, t.inactive, 0)} of
                    inactive)
                    {lowBranch
                      ? `; lowest daily presence is at ${lowBranch.name} (${lowBranch.rate}%)`
                      : ""}
                    .
                  </>
                ),
              },
            ]
        }
      />

      <ForecastCard forecast={presenceForecast} />

      <NextStepsBrief
        title="Student Presence Next Steps"
        subtitle={`Priority attendance follow-ups & dropout prevention actions as of ${day}`}
        items={presenceNextSteps}
        methodologyTip="Prioritizes 11+ day consecutive absence streaks (highest SOS risk), lowest-attendance branches on the latest school day, and the top inactive class cohort."
      />

      <FilterBar filters={[
        { key: "branch", label: "Branches", options: v.options.branch.map((b) => ({ value: b, label: b })) },
        { key: "cls", label: "Classes", options: v.options.cls.map((c) => ({ value: c, label: c })) },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="Students marked"
          value={t.students}
          icon="student"
          variant="featured"
          hint={day}
          comparison={buildKpiComparison({
            current: t.students,
            previous: !sp.branch && !sp.cls && v.options.enrolled > 0 ? v.options.enrolled : t.present,
            polarity: "up",
            periodLabel: !sp.branch && !sp.cls && v.options.enrolled > 0 ? `vs ${fmt(v.options.enrolled)} enrolled` : `vs ${fmt(t.present)} present`,
          })}
        />
        <KpiCard
          index={1}
          label="Absent / leave"
          value={t.absent}
          icon="users"
          hint={day}
          comparison={buildKpiComparison({
            current: currAbsentRate,
            previous: prevAbsentRate,
            polarity: "down",
            periodLabel: `${prevDayLabel} absence rate`,
            unit: "pct",
          })}
        />
        <KpiCard
          index={2}
          label="Away 11+ days"
          value={t.longInactive}
          icon="percent"
          hint="Risk of leaving school"
          comparison={buildKpiComparison({
            current: t.longInactive,
            previous: Math.max(0, t.inactive - t.longInactive),
            polarity: "down",
            periodLabel: "vs 3–10 day streak cohort",
          })}
        />
        <KpiCard
          index={3}
          label="Avg presence (30 days)"
          value={avg30}
          format="pct"
          icon="chart"
          hint="Daily average"
          progress={avg30}
          comparison={buildKpiComparison({
            current: last7Avg,
            previous: priorAvg,
            polarity: "up",
            periodLabel: "Last 7d vs prior days",
            unit: "pct",
          })}
        />
      </div>

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No student presence or inactivity records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="How many students come to school?" question="Daily presence, last 30 days" decision="Find the cause of any sudden drop.">
            <div className="grid-2">
              <Card title="Presence rate each day" sub="% of marked students present">
                <AreaTrend data={v.trend} x="day" y="rate" unit="%" />
              </Card>
              <Card title={`Lowest presence on ${day}`} sub="Branches with 20+ students marked">
                <BarList searchable searchPlaceholder="Search branch..." rows={v.ydayBranch.map((b) => ({ label: b.name, value: b.rate, title: `${b.absent} absent` }))} color={CHART[3]} />
                {lowBranch && <Insight>Lowest: <b>{lowBranch.name}</b> at <b>{lowBranch.rate}%</b>.</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Who has stopped coming?" question="Students away 3 or more school days in a row" decision="Call parents of students away 7+ days today.">
            <div className="grid-2-even">
              <Card title="Students by days away" sub="Current streak (ended in the last 30 days)">
                <Columns data={v.buckets} unit="Students" highlightMax={false} color={CHART[3]} />
              </Card>
              <Card title="What this means" sub="Read in 10 seconds">
                <Insight><b>{fmt(t.inactive)}</b> students are currently away 3+ days.</Insight>
                <Insight><b>{fmt(t.longInactive)}</b> of them are away 11+ days ({pct(t.longInactive, t.inactive, 0)}) and may leave school.</Insight>
                <Insight>Long absences often turn into SOS. Early calls save admissions.</Insight>
                {!sp.branch && !sp.cls && v.options.enrolled > t.students && <Insight>Data check: attendance was marked for <b>{fmt(t.students)}</b> of <b>{fmt(v.options.enrolled)}</b> enrolled students ({pct(t.students, v.options.enrolled, 0)}). Some campuses do not mark attendance in the system.</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Where are inactive students?" question="By branch and class" decision="Ask branch heads to follow up on their list.">
            <div className="grid-2-even">
              <Card title="Branches with most inactive students" sub="Top 10">
                <BarList searchable searchPlaceholder="Search branch..." rows={v.streakBranch.map((b) => ({ label: b.name, value: b.value, title: `${b.long} away 11+ days` }))} />
                {topStreakBranch && <Insight><b>{topStreakBranch.name}</b> has the most ({fmt(topStreakBranch.value)}).</Insight>}
              </Card>
              <Card title="Classes with most inactive students" sub="Top 10">
                <BarList searchable searchPlaceholder="Search class..." rows={v.streakClass.map((c) => ({ label: c.name, value: c.value }))} color={CHART[1]} />
                {topClass && <Insight><b>{topClass.name}</b> has the most inactive students.</Insight>}
              </Card>
            </div>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
