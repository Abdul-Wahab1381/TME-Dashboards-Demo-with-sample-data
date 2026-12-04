import { AlarmClock, CheckCircle2, Hourglass } from "lucide-react";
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
import { Columns, CompareBars, Donut } from "@/components/charts/Charts";
import { getTicketsView } from "@/lib/data/service-hub";
import { computeSeriesForecast } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";
import { OldestTable } from "./Tables";

export const metadata = { title: "Service Hub Tickets · NSE BI" };

export default async function ServiceHubPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [v, allTimeView] = await Promise.all([
    getTicketsView({ region: sp.region, department: sp.department, campus: sp.campus, state: sp.state, period: sp.period }),
    sp.period === "all"
      ? Promise.resolve(null)
      : getTicketsView({ region: sp.region, department: sp.department, campus: sp.campus, state: sp.state, period: "all" }),
  ]);
  const shell = { active: "/dashboards/service-hub", area: "Employee Dashboards", name: "Service Hub Tickets" };
  if (!v) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const t = v.totals;
  const pending = t.total - t.resolved;
  const fullBacklogPending = allTimeView
    ? allTimeView.totals.total - allTimeView.totals.resolved
    : pending;
  const slowDept = [...v.dept].filter((d) => d.tat > 0).sort((a, b) => b.tat - a.tat)[0];
  const busyDept = v.dept[0];
  const topCat = v.cat[0];
  const worstCampus = v.camp[0];
  const stateColors = v.state.map((s) => (s.name === "Resolved" ? CHART[0] : s.name === "Open" ? CHART[3] : s.name === "In progress" ? CHART[1] : CHART[2]));
  const hasData = t.total > 0;
  const allMonths = v.month;
  const latestMonth = allMonths[allMonths.length - 1]?.month ?? "";
  const defaultPeriod = allMonths.length >= 3 ? "3m" : (latestMonth || "all");
  const validPeriods = new Set(["all", "3m", "6m", ...allMonths.map((m) => m.month)]);
  const activePeriod = sp.period && validPeriods.has(sp.period) ? sp.period : defaultPeriod;
  const filteredMonths =
    activePeriod === "all"
      ? allMonths
      : activePeriod === "6m"
        ? allMonths.slice(-6)
        : activePeriod === "3m"
          ? allMonths.slice(-3)
          : allMonths.filter((m) => m.month === activePeriod);
  const displayMonths = filteredMonths.length > 0 ? filteredMonths : allMonths;
  const periodText =
    activePeriod === "all"
      ? "in all months"
      : activePeriod === "3m" || activePeriod === "6m"
        ? `in the last ${activePeriod === "3m" ? 3 : 6} months (to ${latestMonth})`
        : `in ${activePeriod}`;
  const currMo = displayMonths[displayMonths.length - 1] ?? allMonths[allMonths.length - 1];
  const currMoIdx = currMo ? allMonths.findIndex((m) => m.month === currMo.month) : -1;
  const prevMo = currMoIdx > 0 ? allMonths[currMoIdx - 1] : null;
  const moLabel = currMo && prevMo ? `${currMo.month} vs ${prevMo.month}` : "vs prev month";
  const heroBacklogDepts = [...v.dept]
    .filter((d) => d.open > 0)
    .sort((a, b) => b.open - a.open || b.total - a.total);
  const heroDeptItems =
    heroBacklogDepts.length > 0
      ? heroBacklogDepts.map((d) => ({ name: d.name, value: d.open }))
      : [...v.dept].sort((a, b) => b.total - a.total).map((d) => ({ name: d.name, value: d.total }));
  const activeDisplayMonths = displayMonths.filter((m) => m.created > 0);
  const forecastMonths =
    activeDisplayMonths.length >= 2
      ? activeDisplayMonths
      : allMonths.filter((m) => m.created > 0);
  const serviceHubForecast = computeSeriesForecast({
    points: forecastMonths.map((m) => ({
      label: m.month,
      value: Number(pctNum(m.resolved, m.created).toFixed(1)),
    })),
    metricName: "Monthly Ticket Resolution Rate",
    unavailableReason: v.meta.stale
      ? `No forecast: the newest ticket in sample data is from ${shortDate(v.meta.dataTill)}, ${fmt(v.meta.staleDays)} days ago. A projection from data this old would mislead.`
      : undefined,
    unitType: "percent",
    higherIsBetter: true,
    nextPeriodLabel: "Next Month",
  });

  const topBacklogDept = heroBacklogDepts[0];
  const serviceHubNextSteps: NextStepItem[] = !hasData
    ? []
    : [
        ...(topBacklogDept
          ? [{
              priority: "High" as const,
              action: `Clear pending ticket backlog in ${topBacklogDept.name}`,
              detail: `Largest unresolved departmental queue with ${fmt(topBacklogDept.open)} pending tickets out of ${fmt(pending)} network-wide${slowDept ? ` (slowest TAT: ${slowDept.name} at ${slowDept.tat} days)` : ""}.`,
              metricTag: `${fmt(topBacklogDept.open)} pending`,
            }]
          : []),
        ...(t.stale + t.redflag > 0
          ? [{
              priority: "High" as const,
              action: `Escalate ${fmt(t.stale)} tickets waiting 30+ days & ${fmt(t.redflag)} red-flag items`,
              detail: `Oldest unresolved queue items breach SLA targets${worstCampus ? `; ${worstCampus.name} carries the highest campus backlog (${fmt(worstCampus.open)} open)` : ""}.`,
              metricTag: `${fmt(t.stale)} stale`,
            }]
          : []),
        ...(topCat
          ? [{
              priority: "Medium" as const,
              action: `Streamline recurring requests in ${topCat.name}`,
              detail: `Top ticket category accounting for ${pct(topCat.total, t.total, 0)} (${fmt(topCat.total)} tickets) of total volume ${periodText}.`,
              metricTag: `${fmt(topCat.total)} tickets`,
            }]
          : []),
      ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Employee · Service Hub</div>
          <h1>Service Hub tickets</h1>
          <p className="hero-lead"><b>{fmt(t.total)}</b> requests raised {periodText}. <b>{pct(t.resolved, t.total, 0)}</b> are resolved.</p>
          <div className="hero-tags">
            <span className="hero-tag"><CheckCircle2 size={15} /> <b>{fmt(t.resolved)}</b> resolved</span>
            <span className="hero-tag"><AlarmClock size={15} /> <b>{t.tat.toFixed(1)}</b> days avg to close</span>
            <span className="hero-tag warn"><Hourglass size={15} /> <b>{fmt(t.stale)}</b> waiting 30+ days{v.meta.stale ? ` (as of ${shortDate(v.meta.dataTill)})` : ""}</span>
          </div>
          <div className="hero-kpis">
            <KpiCard
              index={0}
              label="Pending tickets"
              value={fullBacklogPending}
              icon="bell"
              hint={
                activePeriod === "all"
                  ? "Full open backlog across all dates"
                  : `Full open backlog (${fmt(pending)} raised ${periodText})`
              }
              comparison={buildKpiComparison({
                current: fullBacklogPending,
                previous: allTimeView ? allTimeView.totals.resolved : t.resolved,
                polarity: "down",
                periodLabel: "vs all-time resolved",
              })}
            />
            <KpiCard
              index={1}
              label="Resolved"
              value={pctNum(t.resolved, t.total)}
              format="pct"
              icon="badge"
              variant="gold"
              hint={`${fmt(t.resolved)} of ${fmt(t.total)}`}
              progress={pctNum(t.resolved, t.total)}
              comparison={buildKpiComparison({
                current:
                  currMo && currMo.created > 0
                    ? pctNum(currMo.resolved, currMo.created)
                    : pctNum(t.resolved, t.total),
                previous:
                  prevMo && prevMo.created > 0
                    ? pctNum(prevMo.resolved, prevMo.created)
                    : null,
                polarity: "up",
                periodLabel: moLabel,
                unit: "pct",
              })}
            />
          </div>
        </div>
        <HeroVisual
          title={heroBacklogDepts.length > 0 ? "Pending backlog by department" : "Tickets by department"}
          sub={heroBacklogDepts.length > 0 ? "Sorted by highest open ticket count" : "Share of all tickets"}
          items={[...heroItems(heroDeptItems, heroBacklogDepts.length > 0 ? "pending" : "tickets")].reverse()}
        />
      </section>

      {v.meta.stale && (
        <DataNotice tone="warn">
          <b>Data is not up to date:</b> the newest ticket in sample data is from <b>{shortDate(v.meta.dataTill)}</b> ({fmt(v.meta.staleDays)} days ago), although the table was refreshed on {shortDate(v.options.uploaded)}. Ticket ages and the pending backlog are shown <b>as of {shortDate(v.meta.dataTill)}</b>, the last ticket date.
        </DataNotice>
      )}

      <ExecutiveBrief
        title="Service Hub Executive Brief — 2-Minute Summary"
        subtitle="Live support ticket resolution rate, departmental turnaround & SLA backlog watchlist"
        items={
          !hasData
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Tickets",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Reset
                      region, department, campus, or status filters to inspect
                      live Service Hub tickets.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: pctNum(t.resolved, t.total) >= 75 ? "green" : "amber",
                  badge: `${pct(t.resolved, t.total, 0)} Resolved`,
                  text: (
                    <>
                      <b>Resolution Throughput:</b> <b>{fmt(t.resolved)}</b> of{" "}
                      <b>{fmt(t.total)}</b> tickets resolved with an average
                      turnaround time of <b>{t.tat.toFixed(1)} days</b>.
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: busyDept ? busyDept.name : "Department Load",
                  text: (
                    <>
                      <b>Volume & Category Standing:</b>{" "}
                      <b>{busyDept?.name ?? "IT"}</b> handles the highest ticket
                      volume (<b>{fmt(busyDept?.total ?? 0)}</b> requests), led
                      by <b>{topCat?.name ?? "Support"}</b> (
                      {pct(topCat?.total ?? 0, t.total, 0)}).
                    </>
                  ),
                },
                {
                  tone: t.stale + t.redflag > 0 ? "red" : "green",
                  badge: `${fmt(t.stale)} Waiting 30+ Days`,
                  text: (
                    <>
                      <b>SLA Backlog Watchlist:</b> <b>{fmt(pending)}</b>{" "}
                      tickets remain pending (<b>{fmt(t.stale)}</b> waiting 30+
                      days and <b>{fmt(t.redflag)}</b> overdue red-flag items)
                      {worstCampus
                        ? `, led by ${worstCampus.name} (${fmt(worstCampus.open)} open)`
                        : ""}
                      .
                    </>
                  ),
                },
              ]
        }
      />

      <ForecastCard forecast={serviceHubForecast} />

      <NextStepsBrief
        title="Service Hub Next Steps"
        subtitle="Priority departmental backlog clearance, SLA escalations & category fixes"
        items={serviceHubNextSteps}
        methodologyTip="Ranks departments by highest open ticket backlog, flags 30+ day stale and red-flag SLA breaches, and surfaces the top recurring request category."
      />

      <FilterBar filters={[
        {
          key: "period",
          label: "Ticket periods",
          defaultValue: defaultPeriod,
          allOptionValue: "all",
          allLabel: "All Ticket Months (YTD / All)",
          options: [
            { value: "3m", label: `Latest Quarter (Last 3M to ${latestMonth || shortDate(v.meta.dataTill)})` },
            { value: "6m", label: `Last 6 Active Months (to ${latestMonth || shortDate(v.meta.dataTill)})` },
            ...allMonths.slice().reverse().map((m) => ({ value: m.month, label: m.month })),
          ],
          quickPresets: [
            ...(latestMonth
              ? [{ label: `Latest Mo (${latestMonth})`, value: latestMonth, title: `Latest Active Month (${latestMonth})` }]
              : []),
            { label: "Latest Qtr (3M)", value: "3m", title: `Latest 3 Active Months up to ${shortDate(v.meta.dataTill)}` },
            { label: "Last 6M", value: "6m", title: `Latest 6 Active Months up to ${shortDate(v.meta.dataTill)}` },
            { label: "YTD / All", value: "all", title: "All Historical Ticket Months" },
          ],
        },
        { key: "region", label: "Regions", options: v.options.region.map((r) => ({ value: r, label: r })) },
        { key: "department", label: "Departments", options: v.options.department.map((d) => ({ value: d, label: d })) },
        { key: "campus", label: "Campuses", options: v.options.campus.map((c) => ({ value: c, label: c })) },
        { key: "state", label: "Statuses", options: v.options.state.map((x) => ({ value: x, label: x })) },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="All tickets"
          value={t.total}
          icon="chart"
          variant="featured"
          hint="Latest status of every request"
          comparison={buildKpiComparison({
            current: currMo?.created ?? null,
            previous: prevMo?.created ?? null,
            polarity: "neutral",
            periodLabel: moLabel,
          })}
        />
        <KpiCard
          index={1}
          label="Open"
          value={t.open}
          icon="bell"
          hint="Not picked up yet"
          comparison={buildKpiComparison({
            current: t.open,
            previous: t.inprog,
            polarity: "down",
            periodLabel: "vs in-progress tickets",
          })}
        />
        <KpiCard
          index={2}
          label="In progress"
          value={t.inprog}
          icon="calculator"
          hint="Assigned to someone"
          comparison={buildKpiComparison({
            current: t.inprog,
            previous: t.open,
            polarity: "neutral",
            periodLabel: "vs unassigned open",
          })}
        />
        <KpiCard
          index={3}
          label="Overdue (red flag)"
          value={t.redflag}
          icon="percent"
          hint="Pending and past due time"
          comparison={buildKpiComparison({
            current: t.redflag,
            previous: t.stale,
            polarity: "down",
            periodLabel: "vs 30d+ waiting backlog",
          })}
        />
      </div>

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No Service Hub ticket records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="Are we keeping up?" question="Tickets raised vs resolved each month" decision="Add staff in months where raised is much higher than resolved.">
            <div className="grid-2">
              <Card title="Raised vs resolved" sub="Green = resolved · Grey = raised">
                <CompareBars data={displayMonths} x="month" a="resolved" b="created" aLabel="Resolved" bLabel="Raised" />
              </Card>
              <Card title="Ticket status" sub="Right now">
                <Donut data={v.state} colors={stateColors} centerLabel="tickets" unit="Tickets" />
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Which teams are slow?" question="Tickets and average days to close by department" decision="Review the process of the slowest team.">
            <div className="grid-2-even">
              <Card title="Pending tickets by department" sub="Not resolved yet">
                <BarList rows={v.dept.map((d) => ({ label: d.name, value: d.open, title: `${fmt(d.total)} total · ${d.tat} days avg` }))} color={CHART[3]} sortDesc />
              </Card>
              <Card title="Average days to close" sub="Resolved tickets only">
                <Columns data={v.dept.filter((d) => d.tat > 0).map((d) => ({ name: d.name.split(" ")[0], value: d.tat }))} unit="Days" />
                {slowDept && <Insight><b>{slowDept.name}</b> is slowest: <b>{slowDept.tat}</b> days on average.</Insight>}
                {busyDept && <Insight><b>{busyDept.name}</b> gets the most tickets ({fmt(busyDept.total)}).</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="What are people asking for?" question="Top request categories and campuses" decision="Fix the root cause of the most common requests.">
            <div className="grid-2-even">
              <Card title="Top categories" sub="All tickets">
                <BarList searchable searchPlaceholder="Search category..." rows={v.cat.map((c) => ({ label: c.name, value: c.total, title: `${c.open} pending` }))} sortDesc />
                {topCat && <Insight><b>{topCat.name}</b> is the most common request ({pct(topCat.total, t.total, 0)}).</Insight>}
              </Card>
              <Card title="Campuses with most pending tickets" sub="Pending volume">
                <BarList searchable searchPlaceholder="Search campus..." rows={v.camp.map((c) => ({ label: c.name, value: c.open, title: `${c.total} total` }))} color={CHART[1]} sortDesc />
                {worstCampus && <Insight><b>{worstCampus.name}</b> has <b>{fmt(worstCampus.open)}</b> pending tickets.</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={4} title="How long are tickets waiting?" question={`Age of pending tickets, as of the last ticket date (${shortDate(v.meta.dataTill)})`} decision="Close or escalate tickets older than 30 days.">
            <div className="grid-2 stretch-row">
              <Card className="fill" title="Pending tickets by age" sub={`Days since raised, as of ${shortDate(v.meta.dataTill)}`}>
                <Columns data={v.aging} unit="Tickets" highlightMax={false} color={CHART[3]} height={360} />
              </Card>
              <Card className="fill" title="Oldest pending tickets" sub="Top 60 (no personal details)">
                <OldestTable rows={v.oldest} />
              </Card>
            </div>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
