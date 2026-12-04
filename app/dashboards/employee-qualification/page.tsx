import { Award, BookOpen, FileWarning } from "lucide-react";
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
import { Columns, Donut } from "@/components/charts/Charts";
import { getQualificationPrev, getQualificationView } from "@/lib/data/employee-qualification";
import { computeSeriesForecast } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";

export const metadata = { title: "Employee Qualification · NSE BI" };

export default async function QualificationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const v = await getQualificationView({ region: sp.region, branch: sp.branch, status: sp.status, level: sp.level });
  const shell = { active: "/dashboards/employee-qualification", area: "Employee Dashboards", name: "Employee Qualification" };
  if (!v) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const t = v.totals;
  const isFiltered = Boolean(sp.region || sp.branch || sp.status || sp.level);
  const prev = await getQualificationPrev({ region: sp.region, branch: sp.branch, status: sp.status, level: sp.level });
  const VS = "vs 30 days ago";
  const topLevel = [...v.levels].sort((a, b) => b.value - a.value)[0];
  const topInst = v.institutes[0];
  const bestBranch = v.branches[0];
  const lowBranch = v.branches[v.branches.length - 1];
  const branchOpts = v.options.branch.filter((b) => !sp.region || b.r === sp.region);
  const short = (x: string) => x.replace(" Education", "").replace("Higher Secondary", "Inter").replace("Secondary", "Matric");
  const hasData = t.staff > 0;
  const qualForecast = computeSeriesForecast({
    points: v.decade.map((d) => ({ label: d.name, value: d.value })),
    metricName: "Qualified Staff Credential Cohort",
    unitType: "count",
    higherIsBetter: true,
    nextPeriodLabel: "Next Decade Cohort",
    // degree-completion decades are not a timeline of the business, so a projection would mislead
    unavailableReason:
      "No forecast here: qualification records show when staff finished their degree, not a monthly or yearly trend of the organisation, so a projection would not be meaningful.",
  });

  const missingHrRecords = Math.max(0, v.options.hrActive - t.staff);
  const belowBachelor = Math.max(0, t.staff - t.graduates);
  const qualNextSteps: NextStepItem[] = !hasData
    ? []
    : [
        ...(t.noDegree + t.noInstitute > 0
          ? [{
              priority: "High" as const,
              action: `Complete missing HRMS credential fields (${fmt(t.noDegree)} degrees, ${fmt(t.noInstitute)} institutes)`,
              detail: `${pct(t.noDegree, t.records, 0)} of education records lack a degree title and ${pct(t.noInstitute, t.records, 0)} lack an institute name — collect verified transcripts.`,
              metricTag: `${fmt(t.noDegree + t.noInstitute)} gaps`,
            }]
          : []),
        ...(lowBranch
          ? [{
              priority: "Medium" as const,
              action: `Upskill or pair senior faculty with ${lowBranch.name}`,
              detail: `Lowest postgraduate share among branches with 10+ staff at ${pct(lowBranch.masters, lowBranch.staff, 0)} (${fmt(lowBranch.masters)} of ${fmt(lowBranch.staff)} Masters+).`,
              metricTag: `${pct(lowBranch.masters, lowBranch.staff, 0)} Masters+`,
            }]
          : []),
        ...(!isFiltered && missingHrRecords > 0
          ? [{
              priority: "Watch" as const,
              action: `Collect education profiles for ${fmt(missingHrRecords)} active HR staff`,
              detail: `HR lists ${fmt(v.options.hrActive)} active staff while ${fmt(t.staff)} have a logged credential; ${fmt(belowBachelor)} documented staff are below Bachelor level.`,
              metricTag: `${fmt(missingHrRecords)} unlogged`,
            }]
          : belowBachelor > 0
            ? [{
                priority: "Watch" as const,
                action: `Target training plans for ${fmt(belowBachelor)} staff below Bachelor level`,
                detail: `${pct(belowBachelor, t.staff, 0)} of documented staff in this selection hold below-Bachelor credentials.`,
                metricTag: `${fmt(belowBachelor)} staff`,
              }]
            : []),
      ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Employee · Qualification</div>
          <h1>Staff qualification</h1>
          <p className="hero-lead"><b>{pct(t.graduates, t.staff, 0)}</b> of <b>{fmt(t.staff)}</b> staff hold a bachelor degree or higher.</p>
          <div className="hero-tags">
            <span className="hero-tag"><Award size={15} /> <b>{fmt(t.masters)}</b> masters or higher</span>
            <span className="hero-tag"><BookOpen size={15} /> <b>{fmt(t.phd)}</b> doctorates</span>
            <span className="hero-tag warn"><FileWarning size={15} /> <b>{pct(t.noDegree, t.records, 0)}</b> records miss degree name</span>
          </div>
          <div className="hero-kpis">
            <KpiCard
              index={0}
              label={sp.status ? "Staff with records" : "Active staff with records"}
              value={t.staff}
              icon="users"
              hint={isFiltered ? "Highest qualification each" : `${pct(t.staff, v.options.hrActive, 0)} of ${fmt(v.options.hrActive)} on the HR list`}
              comparison={buildKpiComparison({
                current: t.staff,
                previous: prev?.staff ?? null,
                polarity: "up",
                periodLabel: VS,
              })}
            />
            <KpiCard
              index={1}
              label="Masters or higher"
              value={pctNum(t.masters, t.staff)}
              format="pct"
              icon="cap"
              variant="gold"
              hint={`${fmt(t.masters)} staff`}
              progress={pctNum(t.masters, t.staff)}
              comparison={buildKpiComparison({
                current: pctNum(t.masters, t.staff),
                previous: prev ? pctNum(prev.masters, prev.staff) : null,
                polarity: "up",
                periodLabel: VS,
                unit: "pct",
              })}
            />
          </div>
        </div>
        <HeroVisual title="Highest qualification" sub="Share of staff" items={heroItems(v.levels.map((l) => ({ name: short(l.name), value: l.value })), "staff")} />
      </section>

      <ExecutiveBrief
        title="Staff Qualification Executive Brief — 2-Minute Summary"
        subtitle="Live HRMS academic credential distribution, postgraduate share & data completeness audit"
        items={
          !hasData
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Records",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Reset
                      region, branch, status, or level filters to inspect staff
                      qualification records.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: "green",
                  badge: `${pct(t.graduates, t.staff, 0)} Graduates+`,
                  text: (
                    <>
                      <b>Credential Strength:</b> <b>{fmt(t.graduates)}</b> of{" "}
                      <b>{fmt(t.staff)}</b> staff hold a Bachelor degree or
                      higher, including <b>{fmt(t.masters)}</b> Masters+ and{" "}
                      <b>{fmt(t.phd)}</b> Doctorate holders.
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: topInst ? topInst.name : "Top University",
                  text: (
                    <>
                      <b>Institutional & Branch Standing:</b>{" "}
                      <b>{topLevel?.name ?? "Bachelor"}</b> is the most common
                      qualification ({pct(topLevel?.value ?? 0, t.staff, 0)})
                      {bestBranch
                        ? `, with ${bestBranch.name} leading in Masters+ share (${pct(bestBranch.masters, bestBranch.staff, 0)})`
                        : ""}
                      .
                    </>
                  ),
                },
                {
                  tone: t.noDegree + t.noInstitute > 0 ? "amber" : "green",
                  badge: `${fmt(t.noDegree)} Missing Degree`,
                  text: (
                    <>
                      <b>HR Data Completeness Watchlist:</b>{" "}
                      <b>{fmt(t.noDegree)}</b> education records are missing a
                      degree title and <b>{fmt(t.noInstitute)}</b> lack an
                      institute name.
                    </>
                  ),
                },
              ]
        }
      />

      <ForecastCard forecast={qualForecast} />

      <NextStepsBrief
        title="Staff Qualification Next Steps"
        subtitle="Priority credential verification, branch faculty mix & HRMS completeness actions"
        items={qualNextSteps}
        methodologyTip="Prioritizes missing degree/institute fields in HRMS, branches with the lowest Masters+ share (10+ staff), and active staff without logged education records."
      />

      <FilterBar filters={[
        { key: "region", label: "Regions", options: v.options.region.map((r) => ({ value: r, label: r })) },
        { key: "branch", label: "Branches", options: branchOpts.map((b) => ({ value: b.b, label: b.b })) },
        { key: "status", label: "Active staff", options: v.options.status.map((x) => ({ value: x, label: x === "all" ? "Everyone (incl. resigned)" : x })) },
        { key: "level", label: "Levels", options: v.options.level.map((x) => ({ value: x, label: x })) },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="Bachelor or higher"
          value={t.graduates}
          icon="cap"
          variant="featured"
          hint={pct(t.graduates, t.staff, 0)}
          comparison={buildKpiComparison({
            current: t.graduates,
            previous: prev?.graduates ?? null,
            polarity: "up",
            periodLabel: VS,
          })}
        />
        <KpiCard
          index={1}
          label="Doctorates"
          value={t.phd}
          icon="book"
          hint="PhD holders"
          comparison={buildKpiComparison({
            current: t.phd,
            previous: prev?.phd ?? null,
            polarity: "up",
            periodLabel: VS,
          })}
        />
        <KpiCard
          index={2}
          label="Education records"
          value={t.records}
          icon="chart"
          hint="After removing duplicates"
          comparison={buildKpiComparison({
            current: t.records,
            previous: prev?.records ?? null,
            polarity: "neutral",
            periodLabel: VS,
          })}
        />
        <KpiCard
          index={3}
          label="Missing institute"
          value={pctNum(t.noInstitute, t.records)}
          format="pct"
          icon="percent"
          hint={`${fmt(t.noInstitute)} records`}
          progress={pctNum(t.noInstitute, t.records)}
          comparison={buildKpiComparison({
            current: pctNum(t.noInstitute, t.records),
            previous: prev ? pctNum(prev.noInstitute, prev.records) : null,
            polarity: "down",
            periodLabel: VS,
            unit: "pct",
          })}
        />
      </div>

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No staff qualification records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="How qualified is our staff?" question="Highest qualification of each employee" decision="Plan training for staff below bachelor level.">
            <div className="grid-2-even">
              <Card title="Staff by highest qualification" sub="One record per employee">
                <Columns data={v.levels.map((l) => ({ name: short(l.name), value: l.value }))} unit="Staff" />
              </Card>
              <Card title="What this means" sub="Read in 10 seconds">
                {topLevel && <Insight>Most staff hold a <b>{topLevel.name}</b> ({pct(topLevel.value, t.staff, 0)}).</Insight>}
                <Insight><b>{fmt(t.staff - t.graduates)}</b> staff are below bachelor level.</Insight>
                <Insight><b>{fmt(t.phd)}</b> staff hold a doctorate.</Insight>
                {!sp.status && !sp.branch && !sp.region && !sp.level && v.options.hrActive > t.staff && <Insight>Data check: HR lists <b>{fmt(v.options.hrActive)}</b> active staff, but only <b>{fmt(t.staff)}</b> have an education record. <b>{fmt(v.options.hrActive - t.staff)}</b> are missing.</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Where are the most qualified staff?" question="Masters or higher by region and branch" decision="Share senior teachers with branches that have fewer.">
            <div className="grid-2-even">
              <Card title="Masters or higher by region" sub="% of staff">
                <BarList rows={v.regions.map((r) => ({ label: r.name, value: Math.round(pctNum(r.masters, r.staff)), title: `${r.masters} of ${r.staff}` }))} />
              </Card>
              <Card title="Branches (10+ staff)" sub="Top and bottom by % masters or higher">
                <BarList searchable searchPlaceholder="Search branch..." rows={[...v.branches.slice(0, 5), ...v.branches.slice(-3)].filter((b, i, a) => a.indexOf(b) === i).map((b) => ({ label: b.name, value: Math.round(pctNum(b.masters, b.staff)), title: `${b.masters} of ${b.staff}` }))} color={CHART[1]} />
                {bestBranch && lowBranch && <Insight>Highest: <b>{bestBranch.name}</b> ({pct(bestBranch.masters, bestBranch.staff, 0)}). Lowest: <b>{lowBranch.name}</b> ({pct(lowBranch.masters, lowBranch.staff, 0)}).</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Where did they study?" question="Top universities and degrees" decision="Build hiring links with the top universities.">
            <div className="grid-2-even">
              <Card title="Top 10 universities" sub="Staff with bachelor or higher">
                <BarList searchable searchPlaceholder="Search university..." rows={v.institutes.map((i) => ({ label: i.name, value: i.value }))} />
                {topInst && <Insight><b>{topInst.name}</b> trained the most staff ({fmt(topInst.value)}).</Insight>}
              </Card>
              <Card title="Top 10 degrees" sub="Highest degree name">
                <BarList searchable searchPlaceholder="Search degree..." rows={v.degrees.map((d) => ({ label: d.name, value: d.value }))} color={CHART[2]} />
              </Card>
            </div>
          </StorySection>

          <StorySection step={4} title="Is the data complete?" question="Data quality of education records" decision="Ask HR to fill missing degree and institute names.">
            <div className="grid-2-even">
              <Card title="When staff finished their degree" sub="By decade (valid years only)">
                <Columns data={v.decade} unit="Staff" />
              </Card>
              <Card title="Missing or wrong data" sub="Education records">
                <Donut data={[
                  { name: "Complete", value: Math.max(0, t.records - t.noDegree) },
                  { name: "No degree name", value: t.noDegree },
                ]} colors={[CHART[0], CHART[3]]} centerLabel="records" unit="Records" />
                <Insight><b>{fmt(t.noInstitute)}</b> records have no institute and <b>{fmt(t.badYear)}</b> have a wrong or missing year.</Insight>
              </Card>
            </div>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
