import { Eye, ShieldCheck, UserX } from "lucide-react";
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
import { AreaTrend, Donut } from "@/components/charts/Charts";
import { getUsageView } from "@/lib/data/bi-usage";
import { computeSeriesForecast, pkNow } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";

export const metadata = { title: "BI Data Driven Decisions · NSE BI" };

const short = (x: string) => x.replace(/^NSE\s+/i, "").replace(/\s+Dashboard(s)?$/i, "").replace(/\s+Analysis$/i, "");

export default async function BiUsagePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const v = await getUsageView({ dashboard: sp.dashboard, days: sp.days });
  const shell = { active: "/dashboards/bi-usage", area: "Head Office", name: "BI Data Driven Decisions" };
  if (!v) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const t = v.totals;
  const d = v.meta.days;
  const adoption = pctNum(t.users - t.never, t.users);
  const p = v.prev;
  const vsLabel = `vs the ${d} days before`;
  // Forecast from full weeks only: the first week of the window and the running week are part-weeks
  // (a 2-day week gave "+24% On Track").
  const pk = pkNow();
  const monday = new Date(Date.UTC(pk.year, pk.month - 1, pk.day));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const thisWeek = monday.toISOString().slice(5, 10).replace("-", "/");
  const fullWeeks = v.weekly.slice(1).filter((w) => w.week !== thisWeek);
  const topDash = v.topDash[0];
  const lowAdoption = v.perDash.filter((p) => p.users >= 5).sort((a, b) => a.active / a.users - b.active / b.users)[0];
  const hasData = t.users > 0 || t.views > 0;
  // With few weeks, or one week far above the rest (393 views against about 100), a line shoots up ("+147% On Track").
  const weekViews = fullWeeks.map((w) => w.views);
  const lastViews = weekViews[weekViews.length - 1] ?? 0;
  const earlier = weekViews.slice(0, -1).sort((a, b) => a - b);
  const typical = earlier.length ? earlier[Math.floor(earlier.length / 2)] : 0;
  const biUsageForecast = computeSeriesForecast({
    unavailableReason:
      weekViews.length < 6
        ? `No forecast: only ${weekViews.length} full weeks in this period. Choose the last 90 days for at least 6 weeks.`
        : typical > 0 && lastViews > typical * 2
          ? `No forecast: the latest full week (${fmt(lastViews)} views) is far above a typical week (${fmt(typical)}), so a projection from it would mislead.`
          : undefined,
    points: fullWeeks.map((w) => ({ label: `Wk ${w.week}`, value: w.views })),
    metricName: "Weekly BI Dashboard Views",
    unitType: "count",
    higherIsBetter: true,
    nextPeriodLabel: "Next Week",
  });

  const biUsageNextSteps: NextStepItem[] = !hasData
    ? []
    : [
      ...(t.never > 0
        ? [{
          priority: (adoption < 50 ? "High" : "Medium") as "High" | "Medium",
          action: `Onboard or review access for ${fmt(t.never)} inactive licensed users`,
          detail: `${pct(t.never, t.users, 0)} of users with BI access did not open any dashboard in the last ${d} days — schedule training or reclaim unused grants.`,
          metricTag: `${fmt(t.never)} inactive`,
        }]
        : []),
      ...(lowAdoption
        ? [{
          priority: "Medium" as const,
          action: `Run adoption check-in for ${short(lowAdoption.name)}`,
          detail: `Lowest active adoption among shared dashboards (${lowAdoption.active} of ${lowAdoption.users} licensed users opened it in the last ${d} days).`,
          metricTag: `${pct(lowAdoption.active, lowAdoption.users, 0)} active`,
        }]
        : []),
      ...(topDash
        ? [{
          priority: "Watch" as const,
          action: `Keep ${short(topDash.name)} & top executive views refreshed`,
          detail: `Most-viewed dashboard with ${fmt(topDash.value)} views (${fmt(t.downloads)} downloads and ${fmt(t.accessChanges)} access changes in the last ${d} days).`,
          metricTag: `${fmt(topDash.value)} views`,
        }]
        : []),
    ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Head Office · Data Driven Decisions</div>
          <h1>Who uses our dashboards?</h1>
          <p className="hero-lead"><b>{fmt(t.users)}</b> people can open <b>{fmt(t.dashboards)}</b> dashboards. <b>{fmt(t.viewers)}</b> opened one in the last {d} days.</p>
          <div className="hero-tags">
            <span className="hero-tag"><Eye size={15} /> <b>{fmt(t.views)}</b> views</span>
            <span className="hero-tag"><ShieldCheck size={15} /> <b>{fmt(t.accessChanges)}</b> access changes</span>
            <span className="hero-tag warn"><UserX size={15} /> <b>{fmt(t.never)}</b> did not open any</span>
          </div>
          <div className="hero-kpis">
            <KpiCard
              index={0}
              label="Active viewers"
              value={t.viewers}
              icon="users"
              hint={`Last ${d} days`}
              comparison={buildKpiComparison({
                current: t.viewers,
                previous: p?.viewers ?? null,
                polarity: "up",
                periodLabel: vsLabel,
              })}
            />
            <KpiCard
              index={1}
              label="Adoption"
              value={adoption}
              format="pct"
              icon="badge"
              variant="gold"
              hint="People with access who opened a dashboard"
              progress={adoption}
              comparison={buildKpiComparison({
                current: adoption,
                previous: p && t.users > 0 ? pctNum(p.active, t.users) : null,
                polarity: "up",
                periodLabel: vsLabel,
                unit: "pct",
              })}
            />
          </div>
        </div>
        <HeroVisual title="Most viewed dashboards" sub={`Share of views, last ${d} days`} items={heroItems(v.topDash.map((x) => ({ name: short(x.name), value: x.value })), "views")} />
      </section>

      <ExecutiveBrief
        title="BI Adoption Executive Brief — 2-Minute Summary"
        subtitle={`Live executive BI portal usage, viewer adoption & governance audit over the last ${d} days`}
        items={
          !hasData
            ? [
              {
                tone: "amber",
                badge: "0 Matching Records",
                text: (
                  <>
                    <b>No data available for the selected criteria:</b> Reset
                    period or dashboard filters to inspect BI usage records.
                  </>
                ),
              },
            ]
            : [
              {
                tone: adoption >= 50 ? "green" : "amber",
                badge: `${adoption.toFixed(0)}% Adoption`,
                text: (
                  <>
                    <b>Executive Portal Engagement:</b>{" "}
                    <b>{fmt(t.viewers)}</b> of <b>{fmt(t.users)}</b> licensed
                    users generated <b>{fmt(t.views)}</b> views in the last{" "}
                    {d} days
                    {topDash
                      ? `, led by ${short(topDash.name)} (${fmt(topDash.value)} views)`
                      : ""}
                    .
                  </>
                ),
              },
              {
                tone: "blue",
                badge: `${fmt(t.dashboards)} Dashboards`,
                text: (
                  <>
                    <b>Governance & Exports Standing:</b>{" "}
                    <b>{fmt(t.downloads)}</b> report downloads,{" "}
                    <b>{fmt(t.edits)}</b> report edits, and{" "}
                    <b>{fmt(t.accessChanges)}</b> permission updates
                    {t.domains > 0 ? <> across <b>{fmt(t.domains)}</b> domains</> : null}.
                  </>
                ),
              },
              {
                tone: t.never > 0 ? "amber" : "green",
                badge: `${fmt(t.never)} Inactive Users`,
                text: (
                  <>
                    <b>License & Access Watchlist:</b> <b>{fmt(t.never)}</b>{" "}
                    users with access ({pct(t.never, t.users, 0)}) did not
                    open a dashboard in {d} days
                    {lowAdoption
                      ? `; lowest adoption on ${short(lowAdoption.name)} (${lowAdoption.active}/${lowAdoption.users} active)`
                      : ""}
                    .
                  </>
                ),
              },
            ]
        }
      />

      <ForecastCard forecast={biUsageForecast} />

      <NextStepsBrief
        title="BI Adoption Next Steps"
        subtitle={`Priority onboarding, low-adoption dashboard reviews & license governance (last ${d} days)`}
        items={biUsageNextSteps}
        methodologyTip="Flags inactive licensed users with zero views in the selected window, dashboards with lowest active-to-granted adoption (min. 5 users), and top-viewed executive assets."
      />

      <FilterBar filters={[
        {
          key: "days",
          label: "Periods",
          defaultValue: "30",
          options: v.options.days.map((x) => ({ value: x, label: `Last ${x} days` })),
          quickPresets: [
            { label: "7D", value: "7", title: "Last 7 Days" },
            { label: "30D", value: "30", title: "Last 30 Days" },
            { label: "90D", value: "90", title: "Last 90 Days" },
            { label: "180D", value: "180", title: "Last 180 Days" },
          ],
        },
        { key: "dashboard", label: "Dashboards", options: v.options.dashboard.map((x) => ({ value: x, label: x })) },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="People with access"
          value={t.users}
          icon="users"
          variant="featured"
          hint={`${fmt(t.grants)} access grants`}
          comparison={buildKpiComparison({
            current: t.users,
            previous: t.viewers,
            polarity: "neutral",
            periodLabel: `vs ${fmt(t.viewers)} active viewers`,
          })}
        />
        <KpiCard
          index={1}
          label="Dashboard views"
          value={t.views}
          icon="chart"
          hint={`Last ${d} days`}
          comparison={buildKpiComparison({
            current: t.views,
            previous: p?.views ?? null,
            polarity: "up",
            periodLabel: vsLabel,
          })}
        />
        <KpiCard
          index={2}
          label="Downloads"
          value={t.downloads}
          icon="book"
          hint="Reports downloaded"
          comparison={buildKpiComparison({
            current: t.downloads,
            previous: p?.downloads ?? null,
            polarity: "neutral",
            periodLabel: vsLabel,
          })}
        />
        <KpiCard
          index={3}
          label="Edits"
          value={t.edits}
          icon="calculator"
          hint="Changes to reports"
          comparison={buildKpiComparison({
            current: t.edits,
            previous: p?.edits ?? null,
            polarity: "neutral",
            periodLabel: vsLabel,
          })}
        />
      </div>

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No dashboard usage or access records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="Are leaders using the data?" question={`Weekly views and viewers, last ${d} days`} decision="Remind teams that rarely open their dashboards.">
            <div className="grid-2">
              <Card title="Views per week" sub="Dashboard opens">
                <AreaTrend data={v.weekly} x="week" y="views" unit="Views" />
              </Card>
              <Card title="What this means" sub="Read in 10 seconds">
                <Insight><b>{adoption.toFixed(0)}%</b> of people with access opened a dashboard in the last {d} days.</Insight>
                {topDash && <Insight>Most used: <b>{topDash.name}</b> ({fmt(topDash.value)} views).</Insight>}
                {lowAdoption && <Insight>Lowest use: <b>{lowAdoption.name}</b> ({lowAdoption.active} of {lowAdoption.users} people opened it).</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Who has access to what?" question="People with access per dashboard and how many used it" decision="Remove access that is never used.">
            <div className="grid-2-even">
              <Card title="Access vs active use" sub={`Value = people who opened it (last ${d} days)`}>
                <BarList searchable searchPlaceholder="Search dashboard..." rows={v.perDash.map((p) => ({ label: short(p.name), value: p.active, title: `${p.active} of ${p.users} with access` }))} sortDesc />
              </Card>
              <Card title="Access by role" sub="Viewer, editor, owner">
                <Donut data={v.roles} colors={[CHART[0], CHART[1], CHART[2], CHART[3]]} centerLabel="people" unit="People" />
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Is the data safe?" question="Sensitive actions on dashboards" decision="Review who downloads and who changes access.">
            <div className="grid-2-even stretch-row">
              <Card className="fill" title="Actions other than viewing" sub={`Last ${d} days`}>
                <BarList searchable searchPlaceholder="Search action..." rows={v.events.map((x) => ({ label: x.name, value: x.value }))} color={CHART[1]} sortDesc />
              </Card>
              <Card className="fill" title="Key points & top viewed dashboards" sub="Security & governance">
                <div>
                  <Insight><b>{fmt(t.downloads)}</b> report downloads and <b>{fmt(t.accessChanges)}</b> access changes in the last {d} days.</Insight>
                  {t.domains > 0 && <Insight>Access is spread over <b>{fmt(t.domains)}</b> email domains.</Insight>}
                  <Insight><b>{fmt(t.never)}</b> people have access but did not open a dashboard in {d} days ({pct(t.never, t.users, 0)}).</Insight>
                  {v.topDash.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div className="card-sub" style={{ fontWeight: 700, marginBottom: 6 }}>
                        Most viewed dashboards (last {d} days)
                      </div>
                      <BarList
                        defaultLimit={5}
                        color={CHART[0]}
                        rows={v.topDash.slice(0, 5).map((x) => ({
                          label: short(x.name),
                          value: x.value,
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
