import { AlarmClock, CalendarCheck, UserX } from "lucide-react";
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
import { AreaTrend, Columns, Donut } from "@/components/charts/Charts";
import { getAttendanceView, monthName } from "@/lib/data/employee-attendance";
import { completeMonths, computeSeriesForecast } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";

export const metadata = { title: "Employee Attendance · NSE BI" };

export default async function EmployeeAttendancePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const v = await getAttendanceView({ month: sp.month, region: sp.region, brand: sp.brand, campus: sp.campus, type: sp.type, scope: sp.scope });
  const shell = { active: "/dashboards/employee-attendance", area: "Employee Dashboards", name: "Employee Attendance" };
  if (!v) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const t = v.totals;
  const rate = pctNum(t.present, t.days);
  const m = monthName(v.meta.month);
  const activeIdx = v.options.month.indexOf(v.meta.month);
  const prevYm = activeIdx >= 0 ? v.options.month[activeIdx + 1] : v.options.month[1];
  const prev = prevYm
    ? await getAttendanceView({
        month: prevYm,
        region: sp.region,
        brand: sp.brand,
        campus: sp.campus,
        type: sp.type,
        scope: sp.scope,
      })
    : null;
  const pt = prev && prev.totals.days > 0 ? prev.totals : null;
  const prevRate = pt ? pctNum(pt.present, pt.days) : null;
  const prevLabel = prevYm ? `vs ${monthName(prevYm)}` : "vs prev month";
  const lowCampus = v.camp[0];
  const highCampus = v.camp[v.camp.length - 1];
  const lowDept = v.dept[0];
  const worstDay = [...v.daily].sort((a, b) => a.rate - b.rate)[0];
  const repeat6 = v.repeat.find((r) => r.name === "6+ days")?.value ?? 0;
  const campusOpts = v.options.campus.filter((c) => (!sp.region || c.r === sp.region) && (!sp.brand || c.b === sp.brand));
  const hasData = t.days > 0;
  // Summer-vacation months (Jun 43%, Jul 16%) are recorded as absences, so they are not normal months:
  // leave them out, and use only the months after the last such dip, or the line shoots to 100%.
  const VACATION_RATE = 60;
  const fullMonths = completeMonths(v.monthly.map((row) => ({ label: row.month, value: row.rate })));
  const lastDip = fullMonths.reduce((acc, row, i) => (row.value < VACATION_RATE ? i : acc), -1);
  const normalMonths = fullMonths.slice(lastDip + 1);
  const attPoints =
    normalMonths.length >= 2
      ? normalMonths
      : v.daily.map((row) => ({ label: row.day, value: row.rate }));
  const attForecast = computeSeriesForecast({
    points: attPoints,
    metricName: "Staff Attendance Rate",
    unitType: "percent",
    higherIsBetter: true,
    nextPeriodLabel: normalMonths.length >= 2 ? "Next Month" : "Next Working Day",
  });

  const attNextSteps: NextStepItem[] = !hasData
    ? []
    : [
        ...(lowCampus
          ? [{
              priority: (lowCampus.rate < 80 ? "High" : "Medium") as "High" | "Medium",
              action: `Review staff attendance with ${lowCampus.name} leadership`,
              detail: `Lowest campus attendance rate in ${m} at ${lowCampus.rate}% (${fmt(lowCampus.absent)} absent days across ${fmt(lowCampus.staff)} staff vs ${rate.toFixed(1)}% network avg).`,
              metricTag: `${lowCampus.rate}% present`,
            }]
          : []),
        ...(repeat6 > 0
          ? [{
              priority: "High" as const,
              action: `Audit ${fmt(repeat6)} staff with 6+ absent days in ${m}`,
              detail: `Chronic absenteeism drives coverage gaps${lowDept ? `; ${lowDept.name} has the lowest departmental attendance (${lowDept.rate}%)` : ""}.`,
              metricTag: `${fmt(repeat6)} staff`,
            }]
          : []),
        ...(t.late > 0
          ? [{
              priority: "Watch" as const,
              action: `Address morning punctuality (${fmt(t.late)} late arrivals)`,
              detail: `Late arrivals represent ${pct(t.late, t.present, 1)} of present days in ${m}${worstDay ? `; sharpest dip occurred on ${worstDay.day} ${m} (${worstDay.rate}%)` : ""}.`,
              metricTag: `${pct(t.late, t.present, 1)} late`,
            }]
          : []),
      ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Employee · Attendance {m}</div>
          <h1>Staff attendance</h1>
          <p className="hero-lead"><b>{rate.toFixed(1)}%</b> attendance across <b>{fmt(t.staff)}</b> {v.meta.scope === "all" ? "staff in the attendance system" : "staff on the HR list"} in {m}.</p>
          <div className="hero-tags">
            <span className="hero-tag"><CalendarCheck size={15} /> <b>{fmt(t.present)}</b> present days</span>
            <span className="hero-tag"><AlarmClock size={15} /> <b>{pct(t.late, t.present, 0)}</b> came late</span>
            <span className="hero-tag warn"><UserX size={15} /> <b>{fmt(repeat6)}</b> staff absent 6+ days</span>
          </div>
          <div className="hero-kpis">
            <KpiCard
              index={0}
              label={v.meta.scope === "all" ? "Staff in attendance system" : "Staff on the HR list"}
              value={t.staff}
              icon="users"
              hint={`Marked in ${m}`}
              comparison={buildKpiComparison({
                current: t.staff,
                previous: pt?.staff ?? null,
                polarity: "neutral",
                periodLabel: prevLabel,
              })}
            />
            <KpiCard
              index={1}
              label="Attendance rate"
              value={rate}
              format="pct"
              icon="badge"
              variant="gold"
              hint="Present ÷ working days"
              progress={rate}
              comparison={buildKpiComparison({
                current: rate,
                previous: prevRate,
                polarity: "up",
                periodLabel: prevLabel,
                unit: "pct",
              })}
            />
          </div>
        </div>
        <HeroVisual title="Staff by type" sub="Share of staff this month" items={heroItems(v.etype.map((e) => ({ name: e.name.replace("Campus ", "").replace(" Staff", ""), value: e.staff })), "staff")} />
      </section>

      <ExecutiveBrief
        title="Staff Attendance Executive Brief — 2-Minute Summary"
        subtitle={`Live workforce presence, punctuality & chronic absence synthesis for ${m}`}
        items={
          !hasData
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Records",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Reset
                      month, region, brand, or campus filters to inspect staff
                      attendance records.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: rate >= 85 ? "green" : "amber",
                  badge: `${rate.toFixed(1)}% Attendance`,
                  text: (
                    <>
                      <b>Attendance Performance:</b> <b>{fmt(t.present)}</b>{" "}
                      present staff-days logged across <b>{fmt(t.staff)}</b>{" "}
                      employees in {m}
                      {highCampus
                        ? `, led by ${highCampus.name} (${highCampus.rate}%)`
                        : ""}
                      .
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: `${fmt(t.absent)} Absent Days`,
                  text: (
                    <>
                      <b>Leave & Punctuality Standing:</b>{" "}
                      <b>{fmt(t.absent)}</b> absent days,{" "}
                      <b>{fmt(t.leave + t.unpaid)}</b> leave days, and{" "}
                      <b>{fmt(t.late)}</b> late arrivals ({pct(t.late, t.present, 1)}{" "}
                      of present days).
                    </>
                  ),
                },
                {
                  tone: repeat6 > 0 ? "red" : "green",
                  badge: `${fmt(repeat6)} Staff 6+ Days Out`,
                  text: (
                    <>
                      <b>Chronic Absence Watchlist:</b> <b>{fmt(repeat6)}</b>{" "}
                      staff were absent 6+ days in {m}
                      {lowCampus
                        ? `; lowest campus rate is at ${lowCampus.name} (${lowCampus.rate}%)`
                        : ""}
                      .
                    </>
                  ),
                },
              ]
        }
      />

      <ForecastCard forecast={attForecast} />

      <NextStepsBrief
        title="Staff Attendance Next Steps"
        subtitle={`Priority campus attendance, chronic absence & punctuality actions for ${m}`}
        items={attNextSteps}
        methodologyTip="Flags the lowest-attendance campus and department, staff with 6+ absent days in the selected month, and late-arrival share."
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
        { key: "brand", label: "Brands", options: v.options.brand.map((b) => ({ value: b, label: b })) },
        { key: "campus", label: "Campuses", options: campusOpts.map((c) => ({ value: c.c, label: c.c })) },
        { key: "type", label: "Contract types", options: v.options.type.map((x) => ({ value: x, label: x })) },
        { key: "scope", label: "Staff (HR list)", options: [{ value: "all", label: "Everyone in attendance system" }] },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="Absent days"
          value={t.absent}
          icon="bell"
          variant="featured"
          hint="Working days missed"
          comparison={buildKpiComparison({
            current: t.absent,
            previous: pt?.absent ?? null,
            polarity: "down",
            periodLabel: prevLabel,
          })}
        />
        <KpiCard
          index={1}
          label="Leave days"
          value={t.leave + t.unpaid}
          icon="calculator"
          hint={`${fmt(t.unpaid)} unpaid`}
          comparison={buildKpiComparison({
            current: t.leave + t.unpaid,
            previous: pt ? pt.leave + pt.unpaid : null,
            polarity: "down",
            periodLabel: prevLabel,
          })}
        />
        <KpiCard
          index={2}
          label="Late arrivals"
          value={t.late}
          icon="percent"
          hint={`${pct(t.late, t.present, 1)} of present days`}
          comparison={buildKpiComparison({
            current: t.late,
            previous: pt?.late ?? null,
            polarity: "down",
            periodLabel: prevLabel,
          })}
        />
        <KpiCard
          index={3}
          label="Left early"
          value={t.early}
          icon="chart"
          hint="Early departures"
          comparison={buildKpiComparison({
            current: t.early,
            previous: pt?.early ?? null,
            polarity: "down",
            periodLabel: prevLabel,
          })}
        />
      </div>
      <DataNotice>
        {v.meta.scope === "all"
          ? <>Showing <b>everyone the attendance system marks &quot;On Job&quot;</b>, including {fmt(v.meta.notInHr)} people who are not active on the HR staff list.</>
          : <>Showing <b>staff on the HR list</b> (active in the HR master). {fmt(v.meta.notInHr)} more people are &quot;On Job&quot; in the attendance system only; choose &quot;Everyone in attendance system&quot; to include them.</>}
      </DataNotice>

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No staff attendance records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="Is attendance improving?" question="Attendance rate by month and by day" decision="Act early when the monthly rate drops.">
            <div className="grid-2-even">
              <Card title="Attendance rate by month" sub="% of working days present">
                <AreaTrend data={v.monthly} x="month" y="rate" unit="%" />
              </Card>
              <Card title={`Daily attendance in ${m}`} sub="% present each day">
                <AreaTrend data={v.daily} x="day" y="rate" unit="%" />
                {worstDay && <Insight>Lowest day: <b>{worstDay.day} {m}</b> at <b>{worstDay.rate}%</b>.</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Which campuses need attention?" question="Attendance rate by campus (lowest first)" decision="Talk to the heads of the lowest campuses.">
            <div className="grid-2 stretch-row">
              <Card className="fill" title="Lowest attendance campuses" sub="Lowest % present first">
                <BarList searchable searchPlaceholder="Search campus..." rows={v.camp.map((c) => ({ label: c.name, value: c.rate, title: `${c.staff} staff · ${c.absent} absent days` }))} color={CHART[3]} />
              </Card>
              <Card className="fill" title="Key points & top attendance campuses" sub="Campuses">
                <div>
                  {lowCampus && <Insight>Lowest: <b>{lowCampus.name}</b> at <b>{lowCampus.rate}%</b>.</Insight>}
                  {highCampus && <Insight>Best: <b>{highCampus.name}</b> at <b>{highCampus.rate}%</b>.</Insight>}
                  <Insight>Overall rate is <b>{rate.toFixed(1)}%</b> for {m}.</Insight>
                  {v.camp.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div className="card-sub" style={{ fontWeight: 700, marginBottom: 6 }}>
                        Highest attendance campuses (% present)
                      </div>
                      <BarList
                        defaultLimit={5}
                        color={CHART[0]}
                        rows={[...v.camp]
                          .reverse()
                          .slice(0, 5)
                          .map((c) => ({
                            label: c.name,
                            value: c.rate,
                            title: `${c.staff} staff · ${c.rate}% present`,
                          }))}
                      />
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Which teams miss the most days?" question="Attendance by department and staff type" decision="Check workload or leave policy in low teams.">
            <div className="grid-2-even">
              <Card title="Lowest attendance departments" sub="Departments with 5+ staff">
                <BarList searchable searchPlaceholder="Search department..." rows={v.dept.map((d) => ({ label: d.name, value: d.rate, title: `${d.staff} staff` }))} color={CHART[1]} />
                {lowDept && <Insight><b>{lowDept.name}</b> has the lowest rate ({lowDept.rate}%).</Insight>}
              </Card>
              <Card title="Attendance by staff type" sub="% present">
                <Columns data={v.etype.map((e) => ({ name: e.name.replace("Campus ", "").replace(" Staff", "").split(" ")[0], value: e.rate }))} unit="%" />
              </Card>
            </div>
          </StorySection>

          <StorySection step={4} title="Is absence a habit?" question={`How many days each staff member was absent in ${m}`} decision="Meet staff absent 6+ days.">
            <div className="grid-2-even">
              <Card title="Staff by absent days" sub="Number of staff">
                <Donut data={v.repeat} colors={[CHART[0], CHART[4], CHART[1], CHART[3]]} centerLabel="staff" unit="Staff" />
              </Card>
              <Card title="What this means" sub="Read in 10 seconds">
                <Insight><b>{fmt(v.repeat[0]?.value ?? 0)}</b> staff had no absence this month.</Insight>
                <Insight><b>{fmt(repeat6)}</b> staff were absent 6 or more days.</Insight>
                {t.never > 0 && <Insight><b>{fmt(t.never)}</b> staff were never marked present (most in <b>{t.neverDept || "-"}</b>). Check if they use the attendance machine.</Insight>}
                <Insight>Late arrivals: <b>{fmt(t.late)}</b> · early departures: <b>{fmt(t.early)}</b>.</Insight>
              </Card>
            </div>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
