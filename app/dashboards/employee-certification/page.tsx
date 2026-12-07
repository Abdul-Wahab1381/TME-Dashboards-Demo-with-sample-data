import { Award, BadgeCheck, FileWarning } from "lucide-react";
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
import { getCertificationView } from "@/lib/data/employee-certification";
import { computeSeriesForecast } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";

export const metadata = { title: "Employee Certification · NSE BI" };

export default async function CertificationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const filters = { province: sp.province, brand: sp.brand, branch: sp.branch, status: sp.status, category: sp.category };
  const [v, prevView] = await Promise.all([getCertificationView(filters), getCertificationView(filters, "prev")]);
  const shell = { active: "/dashboards/employee-certification", area: "Employee Dashboards", name: "Employee Certification" };
  if (!v) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const t = v.totals;
  const isFiltered = Boolean(sp.province || sp.brand || sp.branch || sp.status || sp.category);
  const prev = prevView && prevView.totals.certs > 0 ? prevView.totals : null;
  const VS = "vs 30 days ago";
  const hasData = t.certs > 0;
  const activeOnly = !sp.status;
  const hr = v.options.hrActive;
  const perStaff = t.staff > 0 ? t.certs / t.staff : 0;
  const prevPerStaff = prev && prev.staff > 0 ? prev.certs / prev.staff : null;
  const topCat = v.categories.find((c) => c.name !== "Other" && c.name !== "Not given");
  const topBody = v.bodies[0];
  const topBranch = v.branches[0];
  const branchOpts = v.options.branch.filter((b) => (!sp.brand || b.brand === sp.brand) && (!sp.province || b.p === sp.province));
  const brandCoverage = v.brands
    .filter((b) => b.hr > 0)
    .map((b) => ({ ...b, cov: pctNum(b.staff, b.hr) }))
    .sort((a, b) => b.cov - a.cov);
  const lowBrand = brandCoverage[brandCoverage.length - 1];
  const uncertified = Math.max(0, hr - t.staff);

  const certForecast = computeSeriesForecast({
    // the current year is still running, so forecast from completed years only
    points: v.years.filter((y) => y.name !== String(new Date().getFullYear())).map((y) => ({ label: y.name, value: y.value })),
    metricName: "Certificates earned per year",
    unitType: "count",
    higherIsBetter: true,
    nextPeriodLabel: "Next year",
    window: 4, // older years were recorded far less completely, so they would exaggerate growth
  });

  const nextSteps: NextStepItem[] = !hasData
    ? []
    : [
        ...(activeOnly && !isFiltered && uncertified > 0
          ? [{
              priority: "High" as const,
              action: `Record certifications for ${fmt(uncertified)} active staff with none on file`,
              detail: `HR lists ${fmt(hr)} active staff, but only ${fmt(t.staff)} (${pct(t.staff, hr, 0)}) have any certification in HRMS. Ask campuses to upload missing certificates.`,
              metricTag: `${pct(t.staff, hr, 0)} covered`,
            }]
          : []),
        ...(lowBrand && brandCoverage.length > 1
          ? [{
              priority: "Medium" as const,
              action: `Plan training for ${lowBrand.name}: lowest certified share`,
              detail: `${fmt(lowBrand.staff)} of ${fmt(lowBrand.hr)} active ${lowBrand.name} staff (${pct(lowBrand.staff, lowBrand.hr, 0)}) have a certification on file.`,
              metricTag: `${pct(lowBrand.staff, lowBrand.hr, 0)} certified`,
            }]
          : []),
        ...(t.noBody + t.noYear > 0
          ? [{
              priority: "Watch" as const,
              action: "Fill awarding body and year in HRMS",
              detail: `${pct(t.noBody, t.certs, 0)} of certificates have no awarding body and ${pct(t.noYear, t.certs, 0)} have no readable year, so they can't be verified.`,
              metricTag: `${fmt(t.noBody)} no body`,
            }]
          : []),
      ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Employee · Certification</div>
          <h1>Staff certification</h1>
          <p className="hero-lead">
            <b>{fmt(t.staff)}</b> {activeOnly ? "active " : ""}staff hold <b>{fmt(t.certs)}</b> certificates
            {activeOnly && !isFiltered && hr > 0 ? <> — <b>{pct(t.staff, hr, 0)}</b> of the {fmt(hr)} staff on the HR list</> : null}.
          </p>
          <div className="hero-tags">
            <span className="hero-tag"><BadgeCheck size={15} /> <b>{fmt(t.inhouse)}</b> NSE in-house trainings</span>
            <span className="hero-tag"><Award size={15} /> <b>{fmt(t.recentStaff)}</b> staff certified in the last 3 years</span>
            <span className="hero-tag warn"><FileWarning size={15} /> <b>{pct(t.noBody, t.certs, 0)}</b> have no awarding body</span>
          </div>
          <div className="hero-kpis">
            <KpiCard
              index={0}
              label={activeOnly ? "Certified active staff" : "Certified staff"}
              value={t.staff}
              icon="users"
              hint={activeOnly && !isFiltered && hr > 0 ? `${pct(t.staff, hr, 0)} of ${fmt(hr)} on the HR list` : "At least one certificate"}
              comparison={buildKpiComparison({
                current: t.staff,
                previous: prev?.staff ?? null,
                polarity: "up",
                periodLabel: VS,
              })}
            />
            <KpiCard
              index={1}
              label="Certificates"
              value={t.certs}
              icon="badge"
              variant="gold"
              hint="Repeated rows counted once"
              comparison={buildKpiComparison({
                current: t.certs,
                previous: prev?.certs ?? null,
                polarity: "up",
                periodLabel: VS,
              })}
            />
          </div>
        </div>
        <HeroVisual
          title="Certificates by type"
          sub="Share of certificates"
          items={heroItems(v.categories.filter((c) => c.name !== "Not given").map((c) => ({ name: c.name, value: c.value })), "certificates")}
        />
      </section>

      <ExecutiveBrief
        title="Staff Certification Executive Brief — 2-Minute Summary"
        subtitle="Live HRMS certification coverage, training mix & record completeness"
        items={
          !hasData
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Records",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Reset province, brand, branch, status or type filters.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: activeOnly && !isFiltered && pctNum(t.staff, hr) < 60 ? "amber" : "green",
                  badge: activeOnly && !isFiltered ? `${pct(t.staff, hr, 0)} Covered` : `${fmt(t.staff)} Staff`,
                  text: (
                    <>
                      <b>Coverage:</b> <b>{fmt(t.staff)}</b> staff have <b>{fmt(t.certs)}</b> certificates on file
                      (about <b>{perStaff.toFixed(1)}</b> each)
                      {activeOnly && !isFiltered && hr > 0 ? <>; <b>{fmt(uncertified)}</b> active staff have none recorded</> : null}.
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: topCat ? topCat.name : "Training mix",
                  text: (
                    <>
                      <b>Training mix:</b> {topCat ? <><b>{topCat.name}</b> is the largest named group ({fmt(topCat.value)} certificates, {fmt(topCat.staff)} staff)</> : "No named group yet"}
                      {topBody ? <>, and <b>{topBody.name}</b> is the most common awarding body</> : null}.
                    </>
                  ),
                },
                {
                  tone: t.noBody > 0 ? "amber" : "green",
                  badge: `${pct(t.noBody, t.certs, 0)} No Body`,
                  text: (
                    <>
                      <b>Record completeness:</b> <b>{fmt(t.noBody)}</b> certificates have no awarding body and{" "}
                      <b>{fmt(t.noYear)}</b> have no readable year.
                    </>
                  ),
                },
              ]
        }
      />

      <ForecastCard forecast={certForecast} />

      <NextStepsBrief
        title="Staff Certification Next Steps"
        subtitle="Coverage gaps, brands to train first & HRMS record completeness"
        items={nextSteps}
        methodologyTip="Compares certified staff with the active HR list (Employees_Strength), ranks brands by certified share, and flags certificates without an awarding body or year."
      />

      <FilterBar filters={[
        { key: "province", label: "Provinces", options: v.options.province.map((x) => ({ value: x, label: x })) },
        { key: "brand", label: "Brands", options: v.options.brand.map((x) => ({ value: x, label: x })) },
        { key: "branch", label: "Campuses", options: branchOpts.map((b) => ({ value: b.b, label: b.b })) },
        { key: "status", label: "Active staff", options: v.options.status.map((x) => ({ value: x, label: x === "all" ? "Everyone (incl. resigned)" : x })) },
        { key: "category", label: "Certificate types", options: v.options.category.map((x) => ({ value: x, label: x })) },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="Certificates per staff"
          value={perStaff}
          format="dec1"
          icon="calculator"
          variant="featured"
          hint="Average for certified staff"
          comparison={buildKpiComparison({ current: perStaff, previous: prevPerStaff, polarity: "up", periodLabel: VS })}
        />
        <KpiCard
          index={1}
          label="NSE in-house trainings"
          value={t.inhouse}
          icon="cap"
          hint="Northstar Academy, workshops…"
          comparison={buildKpiComparison({ current: t.inhouse, previous: prev?.inhouse ?? null, polarity: "up", periodLabel: VS })}
        />
        <KpiCard
          index={2}
          label="Certified in last 3 years"
          value={t.recentStaff}
          icon="book"
          hint="Staff with a recent certificate"
          comparison={buildKpiComparison({ current: t.recentStaff, previous: prev?.recentStaff ?? null, polarity: "up", periodLabel: VS })}
        />
        <KpiCard
          index={3}
          label="No awarding body"
          value={pctNum(t.noBody, t.certs)}
          format="pct"
          icon="percent"
          hint={`${fmt(t.noBody)} certificates`}
          progress={pctNum(t.noBody, t.certs)}
          comparison={buildKpiComparison({
            current: pctNum(t.noBody, t.certs),
            previous: prev ? pctNum(prev.noBody, prev.certs) : null,
            polarity: "down",
            periodLabel: VS,
            unit: "pct",
          })}
        />
      </div>

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No certification records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="What certificates do our staff hold?" question="Certificates grouped by type" decision="Grow the in-house and international programmes that most staff take.">
            <div className="grid-2-even">
              <Card title="Certificates by type" sub="Hand-typed names grouped into types">
                <BarList rows={v.categories.map((c) => ({ label: c.name, value: c.value, title: `${fmt(c.staff)} staff` }))} />
              </Card>
              <Card title="Top awarding bodies" sub="Where an awarding body is recorded">
                <BarList searchable searchPlaceholder="Search awarding body..." rows={v.bodies.map((b) => ({ label: b.name, value: b.value }))} color={CHART[1]} />
                {topBody && <Insight><b>{topBody.name}</b> issued the most recorded certificates ({fmt(topBody.value)}).</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Which brands and campuses are covered?" question="Certified staff vs the HR list" decision="Plan training first where the certified share is lowest.">
            <div className="grid-2-even">
              <Card title="Certified share by brand" sub={activeOnly ? "% of active HR staff with a certificate" : "Certified staff by brand"}>
                {activeOnly ? (
                  <BarList rows={brandCoverage.map((b) => ({ label: b.name, value: Math.round(b.cov), title: `${fmt(b.staff)} of ${fmt(b.hr)}` }))} />
                ) : (
                  <BarList rows={v.brands.map((b) => ({ label: b.name, value: b.staff }))} />
                )}
                {lowBrand && activeOnly && <Insight>Lowest: <b>{lowBrand.name}</b> ({pct(lowBrand.staff, lowBrand.hr, 0)} of active staff certified).</Insight>}
              </Card>
              <Card title="Certified staff by campus" sub="Top 15 campuses">
                <BarList searchable searchPlaceholder="Search campus..." rows={v.branches.slice(0, 15).map((b) => ({ label: b.name, value: b.staff, title: `${fmt(b.certs)} certificates` }))} color={CHART[2]} />
                {topBranch && <Insight><b>{topBranch.name}</b> has the most certified staff ({fmt(topBranch.staff)}).</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Is certification growing?" question="Certificates earned per year (last 10 years)" decision="Keep yearly training targets above last year.">
            <div className="grid-2-even">
              <Card title="Certificates per year" sub="Year read from the awarding year field">
                <Columns data={v.years} unit="Certificates" />
              </Card>
              <Card title="Who is certified" sub="Certified staff">
                <Donut data={v.gender} colors={[CHART[0], CHART[1], CHART[3]]} centerLabel="staff" unit="Staff" />
                {v.departments[0] && <Insight><b>{v.departments[0].name}</b> has the most certified staff ({fmt(v.departments[0].value)}).</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={4} title="Is the data complete?" question="Quality of certification records" decision="Ask HR to fill awarding body and year for every certificate.">
            <div className="grid-2-even">
              <Card title="Certificates with an awarding body" sub="All certificates in the selection">
                <Donut data={[
                  { name: "Body recorded", value: Math.max(0, t.certs - t.noBody) },
                  { name: "No awarding body", value: t.noBody },
                ]} colors={[CHART[0], CHART[3]]} centerLabel="certificates" unit="Certificates" />
              </Card>
              <Card title="What this means" sub="Read in 10 seconds">
                <Insight><b>{fmt(t.noYear)}</b> certificates ({pct(t.noYear, t.certs, 0)}) have no readable year, so they are left out of the yearly chart.</Insight>
                <Insight><b>{fmt(t.notGiven)}</b> rows say "N/A" or similar instead of a certificate name.</Insight>
                <Insight>Certificate names are typed by hand, so they are grouped by keywords (e.g. Northstar Academy courses count as NSE in-house training).</Insight>
              </Card>
            </div>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
