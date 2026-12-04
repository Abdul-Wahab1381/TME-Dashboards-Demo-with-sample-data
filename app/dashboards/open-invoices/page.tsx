import { BadgeDollarSign, Receipt, TimerReset } from "lucide-react";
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
import { CompareBars, Donut } from "@/components/charts/Charts";
import { getInvoicesView, monthName } from "@/lib/data/open-invoices";
import { completeMonths, computeSeriesForecast, isMonthJustStarted, pkNow } from "@/lib/forecast";
import { heroItems } from "@/lib/hero";
import { buildKpiComparison } from "@/lib/kpi-comparison";
import { CHART } from "@/lib/theme";
import { fmt, pct, pctNum } from "@/lib/format";

export const metadata = { title: "Open Invoices · NSE BI" };

const rs = (v: number) => (Math.abs(v) >= 1e6 ? `Rs ${(v / 1e6).toFixed(1)}M` : `Rs ${fmt(Math.round(v))}`);

export default async function OpenInvoicesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const requestedMonth = sp.month === "all" ? undefined : sp.month;
  const baseView = await getInvoicesView({ brand: sp.brand, campus: sp.campus, month: requestedMonth, status: sp.status });
  const shell = { active: "/dashboards/open-invoices", area: "Finance Dashboards", name: "Open Invoices" };
  if (!baseView) return <DashboardShell {...shell} live={false}>{null}</DashboardShell>;

  const latestMonth = baseView.options.month[0] ?? "";
  const prevMonth = baseView.options.month[1] ?? "";
  let v = baseView;
  // In the first week of a month the running month is 1-7 days of data ("14% collected"), so open on the
  // last complete month; the running month is still one click away.
  const startMonth = isMonthJustStarted()
    ? baseView.options.month.find((m) => m < pkNow().ym) ?? latestMonth
    : latestMonth;
  let defaultMonth = startMonth;

  if (!sp.month && startMonth) {
    const latestView = await getInvoicesView({
      brand: sp.brand,
      campus: sp.campus,
      month: startMonth,
      status: sp.status,
    });
    if (latestView && latestView.totals.invoices > 0) {
      v = latestView;
    } else {
      defaultMonth = "all";
    }
  }

  const t = v.totals;
  const collected = pctNum(t.paidAmt, t.paidAmt + t.openAmt);
  const activeMonth = sp.month === "all" ? null : (sp.month || (defaultMonth !== "all" ? defaultMonth : null));
  const activeMonthIdx = activeMonth ? v.options.month.indexOf(activeMonth) : -1;
  const compareMonth =
    activeMonthIdx >= 0
      ? v.options.month[activeMonthIdx + 1] ?? null
      : v.options.month[1] ?? null;
  const currentCompareView =
    !activeMonth && latestMonth
      ? await getInvoicesView({
          brand: sp.brand,
          campus: sp.campus,
          month: latestMonth,
          status: sp.status,
        })
      : v;
  const prevMonthView = compareMonth
    ? await getInvoicesView({
        brand: sp.brand,
        campus: sp.campus,
        month: compareMonth,
        status: sp.status,
      })
    : null;
  const ct = currentCompareView?.totals ?? t;
  const pt = prevMonthView && prevMonthView.totals.invoices > 0 ? prevMonthView.totals : null;
  const currCollRate = pctNum(ct.paidAmt, ct.paidAmt + ct.openAmt);
  const prevCollRate = pt ? pctNum(pt.paidAmt, pt.paidAmt + pt.openAmt) : null;
  const prevLabel =
    activeMonth && compareMonth
      ? `vs ${monthName(compareMonth)}`
      : latestMonth && compareMonth
        ? `${monthName(latestMonth)} vs ${monthName(compareMonth)}`
        : "vs prev month";
  const topCampus = v.camp[0];
  const lowRate = v.camp.filter((c) => c.open >= 20).sort((a, b) => a.rate - b.rate)[0];
  const topClass = v.cls[0];
  const topConc = v.conc[0];
  const statusColors = v.status.map((s) => (s.name === "Paid In Full" ? CHART[0] : s.name === "Open" ? CHART[3] : s.name === "Voided" ? "#9aa9a5" : CHART[1]));
  const campusOpts = v.options.campus.filter((c) => !sp.brand || c.b === sp.brand);
  const hasData = t.invoices > 0;
  const forecastMonthly = v.monthly.length >= 2 ? v.monthly : baseView.monthly;
  const openInvForecast = computeSeriesForecast({
    points: completeMonths(forecastMonthly.map((m) => ({ label: m.month, value: m.open * 1_000_000 }))),
    metricName: "Monthly Open Invoice Balance",
    unitType: "currency",
    higherIsBetter: false,
    currencyPrefix: "Rs",
    nextPeriodLabel: "Next Fee Month",
  });

  const openInvNextSteps: NextStepItem[] = !hasData
    ? []
    : [
        ...(topCampus && topCampus.openAmt > 0
          ? [{
              priority: "High" as const,
              action: `Prioritize fee recovery calls at ${topCampus.name}`,
              detail: `Highest open receivables exposure at ${rs(topCampus.openAmt)} across ${fmt(topCampus.open)} unpaid invoices (${topCampus.rate}% collected vs ${collected.toFixed(0)}% network rate).`,
              metricTag: rs(topCampus.openAmt),
            }]
          : []),
        ...(lowRate && lowRate.name !== topCampus?.name
          ? [{
              priority: "Medium" as const,
              action: `Escalate low collection realization at ${lowRate.name}`,
              detail: `Lowest collection rate among campuses with 20+ open invoices (${lowRate.rate}% collected; ${fmt(lowRate.open)} invoices worth ${rs(lowRate.openAmt)} still open).`,
              metricTag: `${lowRate.rate}% collected`,
            }]
          : topClass
            ? [{
                priority: "Medium" as const,
                action: `Target reminder batch for ${topClass.name} open invoices`,
                detail: `Highest open fee concentration by class (${rs(topClass.value)} unpaid across the selected billing view).`,
                metricTag: rs(topClass.value),
              }]
            : []),
        ...(t.lateFee > 0 || topConc
          ? [{
              priority: "Watch" as const,
              action: `Audit ${rs(t.concession)} fee concessions & ${rs(t.lateFee)} late fees`,
              detail: `${topConc ? `Largest concession category is ${topConc.name} (${rs(topConc.value)}). ` : ""}Review overdue balances before next billing cycle.`,
              metricTag: `${fmt(t.open)} open`,
            }]
          : []),
      ];

  return (
    <DashboardShell {...shell} dataTill={shortDate(v.meta.dataTill)} live hasData={hasData}>
      <section className="hero hero-split">
        <div className="hero-mesh" aria-hidden />
        <div className="hero-left">
          <div className="hero-kicker">Finance · Open Invoices</div>
          <h1>Open invoices</h1>
          <p className="hero-lead"><b>{fmt(t.open)}</b> fee invoices are still open, worth <b>{rs(t.openAmt)}</b>.</p>
          <div className="hero-tags">
            <span className="hero-tag"><BadgeDollarSign size={15} /> <b>{collected.toFixed(0)}%</b> of billed fee collected</span>
            <span className="hero-tag"><Receipt size={15} /> <b>{fmt(t.paid)}</b> paid in full</span>
            <span className="hero-tag warn"><TimerReset size={15} /> <b>{rs(t.lateFee)}</b> late fee charged</span>
          </div>
          <div className="hero-kpis">
            <KpiCard
              index={0}
              label="Open invoices"
              value={t.open}
              icon="wallet"
              hint={rs(t.openAmt)}
              comparison={buildKpiComparison({
                current: ct.open,
                previous: pt?.open ?? null,
                polarity: "down",
                periodLabel: prevLabel,
              })}
            />
            <KpiCard
              index={1}
              label="Collected"
              value={collected}
              format="pct"
              icon="badge"
              variant="gold"
              hint={`${rs(t.paidAmt)} paid`}
              progress={collected}
              comparison={buildKpiComparison({
                current: currCollRate,
                previous: prevCollRate,
                polarity: "up",
                periodLabel: prevLabel,
                unit: "pct",
              })}
            />
          </div>
        </div>
        <HeroVisual title="Open amount by brand" sub="Share of open fee" items={heroItems(v.brand.map((b) => ({ name: b.name, value: Math.round(b.value / 1e6) })), "Rs M")} />
      </section>

      <ExecutiveBrief
        title="Open Invoices Executive Brief — 2-Minute Summary"
        subtitle="Live fee collection rate, open receivables exposure & concession audit"
        items={
          !hasData
            ? [
                {
                  tone: "amber",
                  badge: "0 Matching Invoices",
                  text: (
                    <>
                      <b>No data available for the selected criteria:</b> Reset
                      fee month, brand, campus, or status filters to inspect
                      live invoice records.
                    </>
                  ),
                },
              ]
            : [
                {
                  tone: collected >= 80 ? "green" : "amber",
                  badge: `${collected.toFixed(0)}% Collected`,
                  text: (
                    <>
                      <b>Fee Realization:</b> <b>{rs(t.paidAmt)}</b> collected
                      across <b>{fmt(t.paid)}</b> paid-in-full invoices out of{" "}
                      <b>{fmt(t.invoices)}</b> total invoices.
                    </>
                  ),
                },
                {
                  tone: "blue",
                  badge: `${rs(t.concession)} Concessions`,
                  text: (
                    <>
                      <b>Concessions & Late Fees Standing:</b>{" "}
                      <b>{rs(t.concession)}</b> granted in fee concessions
                      {topConc ? ` (led by ${topConc.name}: ${rs(topConc.value)})` : ""}
                      {" "}and <b>{rs(t.lateFee)}</b> charged in late fees.
                    </>
                  ),
                },
                {
                  tone: t.openAmt > 0 ? "red" : "green",
                  badge: `${rs(t.openAmt)} Open`,
                  text: (
                    <>
                      <b>Open Receivables Watchlist:</b>{" "}
                      <b>{fmt(t.open)}</b> open invoices worth{" "}
                      <b>{rs(t.openAmt)}</b> remain unpaid
                      {topCampus
                        ? ` — highest open balance at ${topCampus.name} (${rs(topCampus.openAmt)})`
                        : ""}
                      .
                    </>
                  ),
                },
              ]
        }
      />

      <ForecastCard forecast={openInvForecast} />

      <NextStepsBrief
        title="Open Invoices Next Steps"
        subtitle="Priority overdue campus recovery, low-realization follow-ups & concession audits"
        items={openInvNextSteps}
        methodologyTip="Ranks campuses by largest open PKR balance, lowest collection realization (min. 20 open invoices), and concession/late-fee exposure."
      />

      <FilterBar filters={[
        {
          key: "month",
          label: "Fee months",
          defaultValue: defaultMonth,
          allOptionValue: "all",
          allLabel: "All Fee Months (YTD)",
          options: v.options.month.map((x) => ({ value: x, label: monthName(x) })),
          quickPresets: [
            ...(latestMonth
              ? [{ label: "MTD", value: latestMonth, title: `Latest Fee Month (${monthName(latestMonth)})` }]
              : []),
            ...(prevMonth
              ? [{ label: "Prev Mo", value: prevMonth, title: `Previous Fee Month (${monthName(prevMonth)})` }]
              : []),
            { label: "YTD / All", value: "all", title: "All Fee Months (YTD)" },
          ],
        },
        { key: "brand", label: "Brands", options: v.options.brand.map((b) => ({ value: b, label: b })) },
        { key: "campus", label: "Campuses", options: campusOpts.map((c) => ({ value: c.c, label: c.c })) },
        { key: "status", label: "Statuses", options: v.options.status.map((x) => ({ value: x, label: x })) },
      ]} />

      <div className="kpi-grid kpi-4">
        <KpiCard
          index={0}
          label="All invoices"
          value={t.invoices}
          icon="chart"
          variant="featured"
          hint="In the selection"
          comparison={buildKpiComparison({
            current: ct.invoices,
            previous: pt?.invoices ?? null,
            polarity: "neutral",
            periodLabel: prevLabel,
          })}
        />
        <KpiCard
          index={1}
          label="Open amount (Rs M)"
          value={t.openAmt / 1e6}
          format="dec1"
          icon="wallet"
          hint="Fee still to collect on open invoices"
          comparison={buildKpiComparison({
            current: ct.openAmt / 1e6,
            previous: pt ? pt.openAmt / 1e6 : null,
            polarity: "down",
            periodLabel: prevLabel,
          })}
        />
        <KpiCard
          index={2}
          label="Concessions (Rs M)"
          value={t.concession / 1e6}
          format="dec1"
          icon="percent"
          hint="Sibling, special and other discounts"
          comparison={buildKpiComparison({
            current: ct.concession / 1e6,
            previous: pt ? pt.concession / 1e6 : null,
            polarity: "neutral",
            periodLabel: prevLabel,
          })}
        />
        <KpiCard
          index={3}
          label="Voided"
          value={t.voided}
          icon="bell"
          hint="Cancelled invoices"
          comparison={buildKpiComparison({
            current: ct.voided,
            previous: pt?.voided ?? null,
            polarity: "down",
            periodLabel: prevLabel,
          })}
        />
      </div>

      {!hasData ? (
        <div style={{ marginTop: 16 }}>
          <NoDataState message="No Data Available" subtext="No invoice records match the selected filters in sample data." />
        </div>
      ) : (
        <>
          <StorySection step={1} title="Are fees being collected?" question="Paid vs open fee by month (Rs million)" decision="Chase the months with the most open fee first.">
            <div className="grid-2">
              <Card title="Fee by month" sub="Green = paid · Grey = still open (Rs M)">
                <CompareBars data={v.monthly} x="month" a="paid" b="open" aLabel="Paid" bLabel="Open" />
              </Card>
              <Card title="Invoice status" sub="Number of invoices">
                <Donut data={v.status} colors={statusColors} centerLabel="invoices" unit="Invoices" />
              </Card>
            </div>
          </StorySection>

          <StorySection step={2} title="Where is the money stuck?" question="Open fee by campus" decision="Send recovery teams to the top campuses.">
            <div className="grid-2-even">
              <Card title="Most open fee" sub="Campuses by open amount (Rs M)">
                <BarList searchable searchPlaceholder="Search campus..." rows={v.camp.map((c) => ({ label: c.name, value: Math.round(c.openAmt / 1e5) / 10, title: `${fmt(c.open)} open invoices · ${c.rate}% collected` }))} color={CHART[3]} sortDesc />
                {topCampus && <Insight><b>{topCampus.name}</b> has the most open fee ({rs(topCampus.openAmt)}).</Insight>}
              </Card>
              <Card title="Lowest collection rate" sub="Campuses with 20+ open invoices (% collected)">
                <BarList searchable searchPlaceholder="Search campus..." rows={v.camp.filter((c) => c.open >= 20).sort((a, b) => a.rate - b.rate).map((c) => ({ label: c.name, value: c.rate }))} color={CHART[1]} />
                {lowRate && <Insight>Lowest: <b>{lowRate.name}</b> collected only <b>{lowRate.rate}%</b>.</Insight>}
              </Card>
            </div>
          </StorySection>

          <StorySection step={3} title="Which classes and discounts?" question="Open invoices by class and concessions given" decision="Review concession rules that cost the most.">
            <div className="grid-2-even">
              <Card title="Open invoices by class" sub="Top 10">
                <BarList searchable searchPlaceholder="Search class..." rows={v.cls.map((c) => ({ label: c.name, value: c.value }))} />
                {topClass && <Insight><b>{topClass.name}</b> has the most open invoices ({fmt(topClass.value)}).</Insight>}
              </Card>
              <Card title="Concessions given" sub="Top types (Rs M)">
                <BarList searchable searchPlaceholder="Search concession type..." rows={v.conc.map((c) => ({ label: c.name, value: Math.round(c.value / 1e5) / 10 }))} color={CHART[2]} />
                {topConc && <Insight><b>{topConc.name}</b> is the biggest discount ({rs(topConc.value)}). Total {rs(t.concession)}.</Insight>}
              </Card>
            </div>
          </StorySection>
        </>
      )}
    </DashboardShell>
  );
}
