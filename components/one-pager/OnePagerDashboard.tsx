"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { DataNotes } from "@/components/ui/DataNotice";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Clock,
  DoorOpen,
  GraduationCap,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  UserMinus,
  Users,
} from "lucide-react";
import { MultiLineYAxisTick, TopAllToggle } from "@/components/charts/Charts";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import DatePresetBar, {
  type QuickDatePresetId,
} from "@/components/ui/DatePresetBar";
import { Card, Insight } from "@/components/ui/StorySection";
import {
  ExecutiveSummaryThreeCol,
  type ExecutiveBullet,
} from "@/components/ui/ExecutiveSummary";
import InfoTooltip from "@/components/ui/InfoTooltip";
import ForecastCard from "@/components/ForecastCard";
import NextStepsBrief, { type NextStepItem } from "@/components/NextStepsBrief";
import TableSearch, { TableSearchEmpty } from "@/components/ui/TableSearch";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { authFetch } from "@/lib/auth-fetch";
import { computeSeasonalForecast, computeSeriesForecast } from "@/lib/forecast";
import { resolveTooltipMeta } from "@/lib/tooltip-registry";
import { replaceUrlParams } from "@/lib/url-filters";
import type {
  DatePreset,
  MetricWithComparison,
  OnePagerDashboardData,
} from "@/lib/data/one-pager/types";
import { fmt } from "@/lib/format";
import { CHART, INK } from "@/lib/theme";

function DeltaBadge({
  deltaCount,
  deltaPct,
  inverse = false,
}: {
  deltaCount?: number;
  deltaPct: number;
  inverse?: boolean;
}) {
  const isPositive = deltaPct >= 0;
  const isGood = inverse ? !isPositive : isPositive;
  const pillClass = isGood ? "good" : "bad";
  const Icon = isPositive ? ArrowUpRight : ArrowDownRight;

  const countStr =
    deltaCount !== undefined
      ? deltaCount >= 0
        ? `+${fmt(deltaCount)}`
        : fmt(deltaCount)
      : null;
  const pctStr =
    deltaPct >= 0 ? `+${deltaPct.toFixed(1)}%` : `${deltaPct.toFixed(1)}%`;

  return (
    <span className={`pill ${pillClass} num`}>
      <Icon size={13} style={{ flexShrink: 0 }} />
      {countStr !== null && <span>{countStr}</span>}
      <span>{pctStr}</span>
    </span>
  );
}

function ScorecardBanner({
  metric,
  inverse = false,
  featured = false,
}: {
  metric: MetricWithComparison;
  inverse?: boolean;
  featured?: boolean;
}) {
  const tip = resolveTooltipMeta(metric.label);
  return (
    <div
      className={`kpi op-scorecard ${featured ? "featured" : ""}`}
      style={{ marginBottom: 12, padding: "12px 14px", height: "auto" }}
    >
      <div className="kpi-top" style={{ marginBottom: 4, minHeight: 0 }}>
        <span className="kpi-label">{metric.label}</span>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            flexShrink: 0,
            marginLeft: "auto",
          }}
        >
          <DeltaBadge
            deltaCount={metric.deltaCount}
            deltaPct={metric.deltaPct}
            inverse={inverse}
          />
          <InfoTooltip
            title={metric.label}
            whatItShows={tip.whatItShows}
            howCalculated={tip.howCalculated}
            variant={featured ? "on-dark" : "default"}
          />
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div className="kpi-value num" style={{ fontSize: 27 }}>
          {fmt(metric.current)}
        </div>
        <div className="kpi-hint num" style={{ marginTop: 0, paddingTop: 0 }}>
          vs. prev period: <b>{fmt(metric.previous)}</b>
          {metric.deltaCount !== 0 && (
            <> · change <b>{metric.deltaCount > 0 ? `+${fmt(metric.deltaCount)}` : fmt(metric.deltaCount)}</b></>
          )}
        </div>
      </div>
    </div>
  );
}

/** Labels that mean "no admission source was recorded". */
const NO_SOURCE = new Set(["Not Available", "Unknown"]);

export default function OnePagerDashboard({
  initialData,
  initialPreset = "mtd",
  defaultPreset = "mtd",
}: {
  initialData: OnePagerDashboardData;
  initialPreset?: DatePreset;
  /** What the page opens on with no preset in the link. */
  defaultPreset?: DatePreset;
}) {
  const [preset, setPreset] = useState<DatePreset>(initialPreset);
  const [startDate, setStartDate] = useState(
    initialData.meta.selectedRange.startDate,
  );
  const [endDate, setEndDate] = useState(
    initialData.meta.selectedRange.endDate,
  );
  const [includeToday, setIncludeToday] = useState(
    initialData.meta.selectedRange.includeToday,
  );
  const [activeData, setActiveData] =
    useState<OnePagerDashboardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(
    initialData.meta.error ?? null,
  );
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  function syncUrl(next: {
    preset: DatePreset;
    startDate: string;
    endDate: string;
    includeToday: boolean;
  }) {
    const isCustom = next.preset === "custom";
    replaceUrlParams({
      preset: next.preset !== defaultPreset ? next.preset : undefined,
      startDate: isCustom ? next.startDate : undefined,
      endDate: isCustom ? next.endDate : undefined,
      includeToday: !next.includeToday ? "false" : undefined,
    });
  }

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function applyFilterUpdate(next: {
    preset?: DatePreset;
    startDate?: string;
    endDate?: string;
    includeToday?: boolean;
  }) {
    const nextPreset = next.preset ?? preset;
    const isCustom = nextPreset === "custom";
    const nextStart = isCustom ? (next.startDate ?? startDate) : "";
    const nextEnd = isCustom ? (next.endDate ?? endDate) : "";
    const nextInclude = next.includeToday ?? includeToday;

    setPreset(nextPreset);
    if (isCustom) {
      setStartDate(nextStart);
      setEndDate(nextEnd);
    }
    setIncludeToday(nextInclude);
    syncUrl({
      preset: nextPreset,
      startDate: nextStart,
      endDate: nextEnd,
      includeToday: nextInclude,
    });

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setLoading(true);
    setFetchError(null);

    try {
      const qs = new URLSearchParams();
      if (nextPreset) qs.set("preset", nextPreset);
      if (isCustom && nextStart) qs.set("startDate", nextStart);
      if (isCustom && nextEnd) qs.set("endDate", nextEnd);
      qs.set("includeToday", String(nextInclude));

      const res = await authFetch(`/api/dashboards/one-pager?${qs.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const computed = (await res.json()) as OnePagerDashboardData;
      if (seq !== reqSeqRef.current) return;
      setActiveData(computed);
      setStartDate(computed.meta.selectedRange.startDate);
      setEndDate(computed.meta.selectedRange.endDate);
      setIncludeToday(computed.meta.selectedRange.includeToday);
      if (computed.meta.error) {
        setFetchError(computed.meta.error);
      }
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        return;
      }
      if (seq === reqSeqRef.current) {
        setFetchError(
          "Unable to load live data from sample data. Please try again.",
        );
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
      }
    }
  }

  const miniRegisterList = useMemo(
    () => [
      activeData.dailyRegisters.miniKpis.walkIns,
      activeData.dailyRegisters.miniKpis.campusTour,
      activeData.dailyRegisters.miniKpis.aptBooked,
      activeData.dailyRegisters.miniKpis.paidAdm,
      activeData.dailyRegisters.miniKpis.billGenerated,
      activeData.dailyRegisters.miniKpis.closedAdm,
    ],
    [activeData],
  );

  const [showAllCampuses, setShowAllCampuses] = useState(false);
  const [footfallSearch, setFootfallSearch] = useState("");
  const [campusTargetSearch, setCampusTargetSearch] = useState("");
  const [admissionsSearch, setAdmissionsSearch] = useState("");
  const [withdrawalsSearch, setWithdrawalsSearch] = useState("");

  const filteredFootfallByVisitType = useMemo(() => {
    const q = footfallSearch.trim().toLowerCase();
    if (!q) return activeData.footfall.byVisitType;
    return activeData.footfall.byVisitType.filter(
      (r) =>
        r.visitType.toLowerCase().includes(q) ||
        String(r.count).includes(q) ||
        `${r.deltaPct.toFixed(1)}%`.includes(q),
    );
  }, [activeData.footfall.byVisitType, footfallSearch]);

  const filteredCampusTable = useMemo(() => {
    const q = campusTargetSearch.trim().toLowerCase();
    if (!q) return activeData.dailyRegisters.campusTable;
    return activeData.dailyRegisters.campusTable.filter(
      (r) =>
        r.campusName.toLowerCase().includes(q) ||
        r.region.toLowerCase().includes(q) ||
        String(r.totalTarget).includes(q) ||
        String(r.achieved).includes(q) ||
        String(r.remaining).includes(q),
    );
  }, [activeData.dailyRegisters.campusTable, campusTargetSearch]);

  const filteredAdmissionsBySource = useMemo(() => {
    const q = admissionsSearch.trim().toLowerCase();
    if (!q) return activeData.admissions.bySource;
    return activeData.admissions.bySource.filter(
      (r) =>
        r.source.toLowerCase().includes(q) ||
        String(r.admissions).includes(q) ||
        `${r.deltaPct.toFixed(1)}%`.includes(q),
    );
  }, [activeData.admissions.bySource, admissionsSearch]);

  const filteredWithdrawalsByTier = useMemo(() => {
    const q = withdrawalsSearch.trim().toLowerCase();
    if (!q) return activeData.withdrawals.byTier;
    return activeData.withdrawals.byTier.filter(
      (r) =>
        r.tierCode.toLowerCase().includes(q) ||
        (r.tierLabel ?? "").toLowerCase().includes(q) ||
        String(r.withdrawals).includes(q) ||
        `${r.deltaPct.toFixed(1)}%`.includes(q),
    );
  }, [activeData.withdrawals.byTier, withdrawalsSearch]);

  const sortedCampusChart = useMemo(
    () =>
      [...activeData.campusTargetsChart].sort(
        (a, b) =>
          (Number(b.Achieved) || 0) - (Number(a.Achieved) || 0) ||
          (Number(b.Target) || 0) - (Number(a.Target) || 0),
      ),
    [activeData.campusTargetsChart],
  );

  const visibleCampusChart = useMemo(
    () =>
      showAllCampuses || sortedCampusChart.length <= 10
        ? sortedCampusChart
        : sortedCampusChart.slice(0, 10),
    [showAllCampuses, sortedCampusChart],
  );

  const ng = activeData.netGrowthAndStrength;
  const hasLiveRows =
    activeData.footfall.summary.current > 0 ||
    activeData.admissions.summary.current > 0 ||
    activeData.withdrawals.summary.current > 0 ||
    ng.closingStrength > 0;

  const execColumns = useMemo(() => {
    const adm = activeData.admissions.summary;
    const topSource = activeData.admissions.bySource.find((s) => !NO_SOURCE.has(s.source));
    const ff = activeData.footfall.summary;
    const topVisit = activeData.footfall.byVisitType[0];
    const sos = activeData.withdrawals.summary;
    const topSosTier = activeData.withdrawals.byTier[0];
    const mk = activeData.dailyRegisters.miniKpis;

    const totalTarget = activeData.dailyRegisters.campusTable.reduce(
      (s, c) => s + c.totalTarget,
      0,
    );
    const totalAchieved = activeData.dailyRegisters.campusTable.reduce(
      (s, c) => s + c.achieved,
      0,
    );
    const totalRemaining = activeData.dailyRegisters.campusTable.reduce(
      (s, c) => s + c.remaining,
      0,
    );
    const overallAchPct =
      totalTarget > 0
        ? Number(((totalAchieved / totalTarget) * 100).toFixed(1))
        : 0;
    const highestGapCampus = [...activeData.dailyRegisters.campusTable].sort(
      (a, b) => b.remaining - a.remaining,
    )[0];

    const whatHappened: ExecutiveBullet[] = [
      {
        tone: adm.deltaPct >= 0 ? "green" : "red",
        badge:
          adm.deltaPct >= 0
            ? `+${adm.deltaPct.toFixed(1)}% vs prior`
            : `${adm.deltaPct.toFixed(1)}% vs prior`,
        text: (
          <>
            <b>Admissions Velocity:</b> Logged <b>{fmt(adm.current)}</b> new
            admissions (prior period: <b>{fmt(adm.previous)}</b>), led by{" "}
            <b>{topSource?.source ?? "N/A"}</b> (
            <b>{fmt(topSource?.admissions ?? 0)}</b> students).
          </>
        ),
      },
      {
        tone: ff.deltaPct >= 0 ? "green" : "amber",
        badge:
          ff.deltaPct >= 0
            ? `+${ff.deltaPct.toFixed(1)}% Footfall`
            : `${ff.deltaPct.toFixed(1)}% Footfall`,
        text: (
          <>
            <b>Campus Footfall & Inquiries:</b> Recorded{" "}
            <b>{fmt(ff.current)}</b> campus visits across{" "}
            <b>{activeData.meta.selectedRange.daysCount} days</b>, anchored by{" "}
            <b>{topVisit?.visitType ?? "Walk-ins"}</b> (
            <b>{fmt(topVisit?.count ?? 0)}</b> visits).
          </>
        ),
      },
      {
        tone: sos.current === 0 ? "green" : "red",
        badge:
          sos.deltaPct > 0
            ? `+${sos.deltaPct.toFixed(1)}% Exits`
            : `${sos.deltaPct.toFixed(1)}% Exits`,
        text: (
          <>
            <b>Withdrawals (SOS) Outflow:</b> <b>{fmt(sos.current)}</b> student
            withdrawals recorded (vs. <b>{fmt(sos.previous)}</b> prior period),
            concentrated in <b>{topSosTier?.tierCode ?? "N/A"}</b> (
            <b>{fmt(topSosTier?.withdrawals ?? 0)}</b> exits).
          </>
        ),
      },
    ];

    const whereThingsStand: ExecutiveBullet[] = [
      {
        tone: "blue",
        badge: `${fmt(ng.closingStrength)} Students`,
        text: (
          <>
            <b>Active Network Strength:</b> Closing student strength stands at{" "}
            <b>{fmt(ng.closingStrength)}</b> across reporting campuses (opening
            strength: <b>{fmt(ng.openingStrength)}</b>).
          </>
        ),
      },
      {
        tone: ng.netGrowth.current >= 0 ? "green" : "red",
        badge: `${ng.growthPct >= 0 ? `+${ng.growthPct}%` : `${ng.growthPct}%`} Growth`,
        text: (
          <>
            <b>Net Student Growth:</b> Net movement of{" "}
            <b>
              {ng.netGrowth.current >= 0
                ? `+${fmt(ng.netGrowth.current)}`
                : fmt(ng.netGrowth.current)}
            </b>{" "}
            students (<b>{fmt(ng.admissionsCount)}</b> admissions minus{" "}
            <b>{fmt(ng.sosWithdrawalsCount)}</b> SOS exits).
          </>
        ),
      },
      {
        tone: "blue",
        badge: `${overallAchPct}% Target Met`,
        text: (
          <>
            <b>Daily Register Funnel:</b> <b>{fmt(mk.walkIns.current)}</b>{" "}
            Walk-ins, <b>{fmt(mk.campusTour.current)}</b> Campus Tours,{" "}
            <b>{fmt(mk.billGenerated.current)}</b> Bills Generated, and{" "}
            <b>{fmt(mk.paidAdm.current)}</b> Paid Admissions logged;{" "}
            <b>{fmt(totalAchieved)}</b> of <b>{fmt(totalTarget)}</b> target
            seats achieved.
          </>
        ),
      },
    ];

    const unconvertedBills = Math.max(
      0,
      mk.billGenerated.current - mk.paidAdm.current,
    );

    const needsAttention: ExecutiveBullet[] = [
      {
        tone: totalRemaining > 0 ? "amber" : "green",
        badge: `${fmt(totalRemaining)} Seats Open`,
        text: (
          <>
            <b>Remaining Target Gap:</b> <b>{fmt(totalRemaining)}</b> target
            seats remain open across{" "}
            <b>{activeData.dailyRegisters.campusTable.length}</b> campuses
            {highestGapCampus
              ? `, led by ${highestGapCampus.campusName} (${fmt(highestGapCampus.remaining)} remaining)`
              : ""}
            .
          </>
        ),
      },
      {
        tone: (topSosTier?.withdrawals ?? 0) > 0 ? "red" : "blue",
        badge: topSosTier ? `${topSosTier.tierCode} Watchlist` : "Retention",
        text: (
          <>
            <b>Tier Retention Watchlist:</b> Prioritize retention audits in{" "}
            <b>{topSosTier?.tierLabel ?? "Academic Tiers"}</b> (
            <b>{fmt(topSosTier?.withdrawals ?? 0)}</b> SOS exits in selected
            window).
          </>
        ),
      },
      {
        tone: unconvertedBills > 0 ? "amber" : "green",
        badge: `${fmt(unconvertedBills)} Pending Bills`,
        text: (
          <>
            <b>Challan-to-Paid Conversion:</b> Follow up on{" "}
            <b>{fmt(unconvertedBills)}</b> generated admission bills awaiting
            fee payment to close remaining campus targets.
          </>
        ),
      },
    ];

    return { whatHappened, whereThingsStand, needsAttention };
  }, [activeData, ng]);

  return (
    <>
      <div className="topbar">
        <div className="crumbs">
          Head Office / <b>NSE Dashboards One-Pager</b>
        </div>
        <div className="topbar-right">
          <DataStatusBadge
            hasData={hasLiveRows}
            projectId={activeData.meta.projectId}
          />
          <span className="badge">
            <Clock size={13} /> Data till {activeData.meta.dataUpdatedTill} ·{" "}
            {activeData.meta.refreshRule}
          </span>
          <ThemeToggle />
        </div>
      </div>

      {fetchError && (
        <div className="live-error-banner" role="alert">
          <div>
            <b>Unable to load live data</b> — {fetchError}
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => applyFilterUpdate({})}
          >
            <RotateCcw size={14} /> Retry
          </button>
        </div>
      )}

      <DataNotes notes={activeData.meta.notes} />

      {/* ---------- HERO ---------- */}
      <section className="hero">
        <div className="hero-mesh" aria-hidden />
        <div>
          <div className="hero-kicker">Head Office · Executive One-Pager</div>
          <h1>NSE Dashboards One-Pager</h1>
          <p className="hero-lead">
            Consolidated executive pulse across{" "}
            <b>Footfall, Daily Registers, Campus Targets, Admissions, Withdrawals,</b>{" "}
            and <b>Net Student Strength Growth</b> ({activeData.meta.selectedRange.startDate}{" "}
            to {activeData.meta.selectedRange.endDate}).
          </p>
          <div className="hero-tags">
            <span className="hero-tag">
              <DoorOpen size={15} /> Footfall{" "}
              <b>{fmt(activeData.footfall.summary.current)}</b>
            </span>
            <span className="hero-tag">
              <GraduationCap size={15} /> Admissions{" "}
              <b>{fmt(activeData.admissions.summary.current)}</b>
            </span>
            <span className="hero-tag warn">
              <UserMinus size={15} /> Withdrawals (SOS){" "}
              <b>{fmt(activeData.withdrawals.summary.current)}</b>
            </span>
            <span className="hero-tag">
              <TrendingUp size={15} /> Net Growth (Admissions − SOS){" "}
              <b>
                {ng.netGrowth.current >= 0
                  ? `+${fmt(ng.netGrowth.current)}`
                  : fmt(ng.netGrowth.current)}
              </b>{" "}
              ({ng.growthPct >= 0 ? `+${ng.growthPct}%` : `${ng.growthPct}%`})
            </span>
          </div>
        </div>

        <div className="hero-points">
          <div className="hero-point">
            <Target size={18} />
            <div>
              <b>Active Comparison Window ({activeData.meta.selectedRange.daysCount} days)</b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                Compared against prior period{" "}
                {activeData.meta.selectedRange.prevStartDate} →{" "}
                {activeData.meta.selectedRange.prevEndDate}.
              </div>
            </div>
          </div>
          <div className="hero-point">
            <Users size={18} />
            <div>
              <b>Network Student Strength: {fmt(ng.closingStrength)}</b>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                Opening {fmt(ng.openingStrength)} · Strength change{" "}
                {ng.absoluteChange >= 0
                  ? `+${fmt(ng.absoluteChange)}`
                  : fmt(ng.absoluteChange)}{" "}
                students (all movements, incl. transfers; not the same as Net Growth).
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- COLOR-CODED 3-COLUMN EXECUTIVE MANAGEMENT SUMMARY ---------- */}
      <ExecutiveSummaryThreeCol
        title="Executive Management Summary — 2-Minute Network Pulse"
        subtitle={`Sample data synthesis across Footfall, Daily Registers, Targets, Admissions, Withdrawals & Strength (${activeData.meta.selectedRange.startDate} → ${activeData.meta.selectedRange.endDate})`}
        whatHappened={execColumns.whatHappened}
        whereThingsStand={execColumns.whereThingsStand}
        needsAttention={execColumns.needsAttention}
      />

      {/* ---------- FORECAST ---------- */}
      <ForecastCard
        forecast={
          // Seasonal: next window = the same window last year x this window's pace vs last year.
          // (A straight line through two windows predicted 0 admissions.)
          activeData.admissions.seasonal
            && activeData.meta.selectedRange.daysCount >= 7
            ? computeSeasonalForecast({
                labels: [
                  `${activeData.meta.selectedRange.startDate} – ${activeData.meta.selectedRange.endDate}`,
                  `${activeData.admissions.seasonal.nextStart} – ${activeData.admissions.seasonal.nextEnd}`,
                ],
                current: [activeData.admissions.summary.current, 0],
                previous: [activeData.admissions.seasonal.lastYearSameWindow, activeData.admissions.seasonal.lastYearNextWindow],
                runningIndex: -1,
                metricName: "Network confirmed admissions",
                higherIsBetter: true,
              })
            : computeSeriesForecast({
                points: [],
                metricName: "Network confirmed admissions",
                unitType: "count",
                higherIsBetter: true,
                unavailableReason:
                  activeData.meta.selectedRange.daysCount < 7
                    ? `The selected window is only ${activeData.meta.selectedRange.daysCount} day(s): choose at least 7 days for a forecast.`
                    : "Last year's data for this window is not available yet.",
              })
        }
      />

      {/* ---------- NEXT STEPS ---------- */}
      <NextStepsBrief
        title="One-Pager Network Next Steps"
        subtitle={`Top cross-network actions across admissions, withdrawals & campus targets (${activeData.meta.selectedRange.startDate} → ${activeData.meta.selectedRange.endDate})`}
        items={(() => {
          if (!hasLiveRows) return [];
          const items: NextStepItem[] = [];
          const laggingTarget = [...activeData.dailyRegisters.campusTable]
            .filter((c) => c.totalTarget > 0)
            .sort((a, b) => a.achievementPct - b.achievementPct)[0];
          if (laggingTarget) {
            items.push({
              priority: laggingTarget.achievementPct < 70 ? "High" : "Medium",
              action: `Close admission target gap at ${laggingTarget.campusName}`,
              detail: `Lowest target realization at ${laggingTarget.achievementPct.toFixed(0)}% (${fmt(laggingTarget.achieved)} of ${fmt(laggingTarget.totalTarget)} seats achieved; ${fmt(laggingTarget.remaining)} remaining).`,
              metricTag: `${fmt(laggingTarget.remaining)} seats left`,
            });
          }
          if (activeData.withdrawals.summary.current > 0) {
            const topTier = [...activeData.withdrawals.byTier].sort(
              (a, b) => b.withdrawals - a.withdrawals,
            )[0];
            items.push({
              priority:
                activeData.withdrawals.summary.deltaPct > 0 ? "High" : "Medium",
              action: `Contain student withdrawals (${fmt(activeData.withdrawals.summary.current)} SOS)`,
              detail: `${topTier ? `${topTier.tierLabel} accounts for ${fmt(topTier.withdrawals)} exits; ` : ""}net growth is ${ng.netGrowth.current >= 0 ? `+${fmt(ng.netGrowth.current)}` : fmt(ng.netGrowth.current)} (${ng.growthPct >= 0 ? `+${ng.growthPct}%` : `${ng.growthPct}%`}).`,
              metricTag: `${fmt(activeData.withdrawals.summary.current)} SOS`,
            });
          }
          const topVisit = activeData.footfall.byVisitType[0];
          if (topVisit) {
            items.push({
              priority: "Watch",
              action: `Convert ${topVisit.visitType} footfall into paid admissions`,
              detail: `${fmt(activeData.footfall.summary.current)} total campus visitors (${activeData.footfall.summary.deltaPct >= 0 ? `+${activeData.footfall.summary.deltaPct}%` : `${activeData.footfall.summary.deltaPct}%`} vs prior period), led by ${topVisit.visitType} (${fmt(topVisit.count)}).`,
              metricTag: `${fmt(activeData.footfall.summary.current)} visits`,
            });
          }
          return items;
        })()}
        methodologyTip="Ranks the campus furthest behind admission target, largest withdrawal (SOS) tier pressure, and top footfall conversion channel from the active date window."
      />

      {/* ---------- TOP CONTROL: INTERACTIVE DATE RANGE PICKER ---------- */}
      <div
        className="filters op-filters-bar"
        role="region"
        aria-label="Date range controls"
        aria-busy={loading}
      >
        {loading && (
          <div
            className="nx-route-progress"
            role="progressbar"
            aria-label="Updating One-Pager metrics"
          />
        )}
        <div className="op-date-top-row">
          <span className="filters-label">
            <Calendar size={16} /> Date Range
          </span>

          <SearchSelect
            className="select op-preset-select"
            aria-label="Date preset"
            value={preset}
            onChange={(e) =>
              applyFilterUpdate({ preset: e.target.value as DatePreset })
            }
          >
            <option value="mtd">This month to date (MTD)</option>
            <option value="last7">Last 7 days</option>
            <option value="last30">Last 30 days</option>
            <option value="quarter">This quarter (Q4)</option>
            <option value="ytd">Academic year to date</option>
            <option value="custom">Custom date range</option>
          </SearchSelect>

          <label className="op-include-today">
            <input
              type="checkbox"
              checked={includeToday}
              onChange={(e) =>
                applyFilterUpdate({ includeToday: e.target.checked })
              }
              style={{ accentColor: "var(--c1)", width: 15, height: 15 }}
            />
            <span>Include today</span>
          </label>
        </div>

        <DatePresetBar
          activePreset={
            preset === "last7"
              ? "last7"
              : preset === "last30"
                ? "last30"
                : preset === "mtd"
                  ? "mtd"
                  : preset === "ytd"
                    ? "ytd"
                    : "custom"
          }
          showAllOption={false}
          onSelectPreset={(p: QuickDatePresetId) => {
            if (
              p === "last7" ||
              p === "last30" ||
              p === "mtd" ||
              p === "ytd"
            ) {
              void applyFilterUpdate({ preset: p });
            }
          }}
        />

        <div className="op-date-range-row">
          <label className="date-input-label">
            <span>From</span>
            <input
              type="date"
              className="select date-input"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) =>
                applyFilterUpdate({
                  preset: "custom",
                  startDate: e.target.value,
                })
              }
            />
          </label>

          <label className="date-input-label">
            <span>To</span>
            <input
              type="date"
              className="select date-input"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) =>
                applyFilterUpdate({
                  preset: "custom",
                  endDate: e.target.value,
                })
              }
            />
          </label>
        </div>

        <div className="op-date-actions">
          {loading && (
            <span className="filter-sync-pill" role="status" aria-live="polite">
              <Loader2 size={13} className="nx-spin" /> Updating…
            </span>
          )}
          <button
            type="button"
            className="btn-ghost op-reset-btn"
            onClick={() =>
              applyFilterUpdate({
                preset: defaultPreset,
                startDate: initialData.meta.selectedRange.startDate,
                endDate: initialData.meta.selectedRange.endDate,
                includeToday: true,
              })
            }
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>
      </div>

      {/* ---------- ROW 1: 3-COLUMN RESPONSIVE GRID ---------- */}
      {!hasLiveRows ? (
        <div style={{ marginTop: 14 }}>
          <NoDataState message="No data available" />
        </div>
      ) : (
        <>
          <section className="section" style={{ marginTop: 14 }}>
            <div className="op-grid-a">
              {/* CARD 1 — FOOTFALL */}
              <Card
                title={`1 · Footfall — ${fmt(activeData.footfall.summary.current)} Visitors (${activeData.footfall.summary.deltaPct >= 0 ? `+${activeData.footfall.summary.deltaPct}%` : `${activeData.footfall.summary.deltaPct}%`})`}
                sub="Campus visitor volume & visit-type breakdown vs. previous period"
                decision={
                  activeData.footfall.byVisitType[0]
                    ? `Prioritize front-desk conversion on ${activeData.footfall.byVisitType[0].visitType} (${fmt(activeData.footfall.byVisitType[0].count)} visits).`
                    : "Convert daily campus walk-in visits into registered enquiries."
                }
              >
                <ScorecardBanner metric={activeData.footfall.summary} featured />

                <TableSearch
                  value={footfallSearch}
                  onChange={setFootfallSearch}
                  placeholder="Search visit type..."
                  totalCount={activeData.footfall.byVisitType.length}
                  filteredCount={filteredFootfallByVisitType.length}
                />
                {filteredFootfallByVisitType.length === 0 ? (
                  <TableSearchEmpty
                    query={footfallSearch}
                    onClear={() => setFootfallSearch("")}
                  />
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Visit Type</th>
                          <th className="r">Count</th>
                          <th className="r">% Δ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredFootfallByVisitType.map((row) => (
                          <tr key={row.visitType}>
                            <td>
                              <b>{row.visitType}</b>
                            </td>
                            <td className="r num">
                              <b>{fmt(row.count)}</b>
                            </td>
                            <td className="r">
                              <DeltaBadge deltaPct={row.deltaPct} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* CARD 2 — DAILY REGISTERS */}
              <div className="op-col-match-wrap op-col-tall-slot">
                <Card
                  className="op-col-tall"
                  title={`2 · Daily Registers — ${fmt(activeData.dailyRegisters.miniKpis.paidAdm.current)} Paid Admissions`}
                  sub="6 funnel stage scorecards & campus target achievement table"
                  decision="Follow up on unpaid registrations and test-assessed enquiries to lift conversion into paid admissions."
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                      gap: 8,
                      marginBottom: 14,
                    }}
                  >
                    {miniRegisterList.map((m) => (
                      <div
                        key={m.label}
                        style={{
                          background: "var(--surface-2)",
                          border: "1px solid var(--line)",
                          borderRadius: 12,
                          padding: "10px 10px 8px",
                        }}
                      >
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: "var(--ink-2)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                          title={m.label}
                        >
                          {m.label}
                        </div>
                        <div
                          className="num"
                          style={{
                            fontSize: 19,
                            fontWeight: 800,
                            color: "var(--ink)",
                            margin: "2px 0 4px",
                          }}
                        >
                          {fmt(m.current)}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            fontSize: 12,
                            color: "var(--ink-3)",
                          }}
                        >
                          <span className="num">Prev {fmt(m.previous)}</span>
                          <span
                            className="num"
                            style={{
                              fontWeight: 800,
                              color: m.deltaPct >= 0 ? "var(--good)" : "var(--bad)",
                            }}
                          >
                            {m.deltaPct >= 0 ? `+${m.deltaPct}%` : `${m.deltaPct}%`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <TableSearch
                    value={campusTargetSearch}
                    onChange={setCampusTargetSearch}
                    placeholder="Search campus name..."
                    totalCount={activeData.dailyRegisters.campusTable.length}
                    filteredCount={filteredCampusTable.length}
                  />
                  {filteredCampusTable.length === 0 ? (
                    <TableSearchEmpty
                      query={campusTargetSearch}
                      onClear={() => setCampusTargetSearch("")}
                    />
                  ) : (
                    <div className="table-wrap mobile-cards">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Campus Name</th>
                            <th className="r">Total</th>
                            <th className="r">Achieved</th>
                            <th className="r">Remaining</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCampusTable.map((row) => (
                            <tr key={row.campusName}>
                              <td className="mobile-primary" data-label="Campus Name">
                                <b>{row.campusName}</b>
                              </td>
                              <td className="r num" data-label="Total Target">{fmt(row.totalTarget)}</td>
                              <td className="r num" data-label="Achieved">
                                <b style={{ color: "var(--good)" }}>
                                  {fmt(row.achieved)}
                                </b>
                              </td>
                              <td className="r num" data-label="Remaining">{fmt(row.remaining)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </div>

              {/* CARD 3 — CAMPUS TARGETS & ACHIEVEMENTS */}
              <Card
                title={
                  sortedCampusChart[0]
                    ? `3 · Campus Targets — Led by ${sortedCampusChart[0].campusName} (${fmt(sortedCampusChart[0].Achieved)} Achieved)`
                    : "3 · Campus Targets & Achievements"
                }
                sub="Target vs. Achieved admissions across campuses"
                decision="Focus regional admissions support on campuses with the largest remaining target gap."
                right={
                  <TopAllToggle
                    total={sortedCampusChart.length}
                    limit={10}
                    showAll={showAllCampuses}
                    onToggle={setShowAllCampuses}
                  />
                }
              >
                {sortedCampusChart.length === 0 ? (
                  <NoDataState height={200} />
                ) : (
                  <div
                    className={
                      showAllCampuses && sortedCampusChart.length > 10
                        ? "chart-scroll-y is-capped"
                        : "chart-scroll-y"
                    }
                  >
                    <div
                      style={{
                        width: "100%",
                        minWidth: 0,
                        height: visibleCampusChart.length * 32 + 44,
                      }}
                    >
                      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
                        <BarChart
                          data={visibleCampusChart}
                          layout="vertical"
                          margin={{ top: 6, right: 38, left: 4, bottom: 4 }}
                          barGap={3}
                        >
                          <CartesianGrid
                            horizontal={false}
                            stroke={INK.grid}
                            strokeDasharray="3 6"
                          />
                          <XAxis
                            type="number"
                            stroke={INK.muted}
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            type="category"
                            dataKey="campusName"
                            stroke={INK.soft}
                            width={168}
                            interval={0}
                            tickLine={false}
                            axisLine={false}
                            tick={
                              <MultiLineYAxisTick
                                maxCharsPerLine={21}
                                maxLines={2}
                                fontSize={12}
                              />
                            }
                          />
                          <Tooltip
                            content={({ active, payload, label }) => {
                              if (!active || !payload?.length) return null;
                              const fullCampus =
                                payload[0]?.payload?.campusName ?? label;
                              return (
                                <div className="tip">
                                  <div className="tip-title">{fullCampus}</div>
                                  {payload.map((entry) => (
                                    <div key={entry.name} className="tip-row">
                                      <span>{entry.name}</span>
                                      <b className="num">
                                        {Number(entry.value ?? 0).toLocaleString(
                                          "en-US",
                                        )}
                                      </b>
                                    </div>
                                  ))}
                                </div>
                              );
                            }}
                          />
                          <Bar
                            dataKey="Target"
                            fill={CHART[1]}
                            radius={[0, 6, 6, 0]}
                            barSize={11}
                          >
                            <LabelList
                              dataKey="Target"
                              position="right"
                              formatter={(v: unknown) => fmt(Number(v ?? 0))}
                              style={{
                                fill: INK.muted,
                                fontSize: 12,
                                fontWeight: 700,
                              }}
                            />
                          </Bar>
                          <Bar
                            dataKey="Achieved"
                            fill={CHART[0]}
                            radius={[0, 6, 6, 0]}
                            barSize={11}
                          >
                            <LabelList
                              dataKey="Achieved"
                              position="right"
                              formatter={(v: unknown) => fmt(Number(v ?? 0))}
                              style={{
                                fill: INK.soft,
                                fontSize: 12,
                                fontWeight: 800,
                              }}
                            />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
                <div className="legend" style={{ justifyContent: "center" }}>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[0] }} />
                    Achieved Admissions
                  </span>
                  <span className="legend-item">
                    <span className="swatch" style={{ background: CHART[1] }} />
                    Period Target
                  </span>
                </div>
              </Card>
            </div>
          </section>

          {/* ---------- ROW 2: BALANCED 2-COLUMN GRID (4 · ADMISSIONS | 5 · WITHDRAWALS + 6 · NET GROWTH) ---------- */}
          <section className="section" style={{ marginTop: 16 }}>
            <div className="op-grid-b">
              {/* LEFT COLUMN — CARD 4: ADMISSIONS */}
              <div className="op-col-match-wrap op-b-left-slot">
                <Card
                  className="op-col-tall"
                  title={`4 · Admissions — ${fmt(activeData.admissions.summary.current)} Confirmed (${activeData.admissions.summary.deltaPct >= 0 ? `+${activeData.admissions.summary.deltaPct}%` : `${activeData.admissions.summary.deltaPct}%`})`}
                  sub="Confirmed admissions by acquisition channel vs. previous period"
                  decision={
                    (() => {
                      const rows = activeData.admissions.bySource;
                      const total = rows.reduce((a, r) => a + r.admissions, 0);
                      const missing = rows.filter((r) => NO_SOURCE.has(r.source)).reduce((a, r) => a + r.admissions, 0);
                      const top = rows.find((r) => !NO_SOURCE.has(r.source) && r.admissions > 0);
                      if (total > 0 && missing / total >= 0.25)
                        return `${fmt(missing)} of ${fmt(total)} admissions have no source recorded: ask campuses to fill it in before moving marketing spend.${top ? ` Among recorded sources, ${top.source} leads (${fmt(top.admissions)}).` : ""}`;
                      return top
                        ? `Double down on ${top.source} (${fmt(top.admissions)} admissions) while coaching lower-converting channels.`
                        : "Reallocate marketing spend toward top-converting admission sources.";
                    })()
                  }
                >
                  <ScorecardBanner metric={activeData.admissions.summary} featured />

                  <TableSearch
                    value={admissionsSearch}
                    onChange={setAdmissionsSearch}
                    placeholder="Search admission source..."
                    totalCount={activeData.admissions.bySource.length}
                    filteredCount={filteredAdmissionsBySource.length}
                  />
                  {filteredAdmissionsBySource.length === 0 ? (
                    <TableSearchEmpty
                      query={admissionsSearch}
                      onClear={() => setAdmissionsSearch("")}
                    />
                  ) : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Source</th>
                            <th className="r">Admissions</th>
                            <th className="r">% Δ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredAdmissionsBySource.map((row) => (
                            <tr key={row.source}>
                              <td>
                                <b>{row.source}</b>
                              </td>
                              <td className="r num">
                                <b>{fmt(row.admissions)}</b>
                              </td>
                              <td className="r">
                                <DeltaBadge deltaPct={row.deltaPct} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </div>

              {/* RIGHT COLUMN — STACKED: 5 · WITHDRAWALS (SOS) + 6 · NET GROWTH */}
              <div className="op-right-stack">
                <Card
                  title={`5 · Withdrawals (SOS) — ${fmt(activeData.withdrawals.summary.current)} Exits (${activeData.withdrawals.summary.deltaPct >= 0 ? `+${activeData.withdrawals.summary.deltaPct}%` : `${activeData.withdrawals.summary.deltaPct}%`})`}
                  sub="Student exits by academic tier code vs. previous period"
                  decision={
                    activeData.withdrawals.byTier[0]
                      ? `Intervene early on retention in tier ${activeData.withdrawals.byTier[0].tierCode} (${fmt(activeData.withdrawals.byTier[0].withdrawals)} withdrawals).`
                      : "Audit SOS exit reasons with campus heads to curb preventable withdrawals."
                  }
                >
                  <ScorecardBanner
                    metric={activeData.withdrawals.summary}
                    inverse
                  />

                  <TableSearch
                    value={withdrawalsSearch}
                    onChange={setWithdrawalsSearch}
                    placeholder="Search academic tier..."
                    totalCount={activeData.withdrawals.byTier.length}
                    filteredCount={filteredWithdrawalsByTier.length}
                  />
                  {filteredWithdrawalsByTier.length === 0 ? (
                    <TableSearchEmpty
                      query={withdrawalsSearch}
                      onClear={() => setWithdrawalsSearch("")}
                    />
                  ) : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Tier Code</th>
                            <th className="r">Withdrawals</th>
                            <th className="r">% Δ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredWithdrawalsByTier.map((row) => {
                            const showDesc =
                              Boolean(row.tierLabel) &&
                              row.tierLabel.trim().toLowerCase() !==
                              row.tierCode.trim().toLowerCase();
                            return (
                              <tr key={row.tierCode}>
                                <td>
                                  <b>{row.tierCode}</b>
                                  {showDesc && (
                                    <span style={{ color: "var(--ink-3)", fontSize: 12 }}>
                                      {" "}
                                      · {row.tierLabel}
                                    </span>
                                  )}
                                </td>
                                <td className="r num">
                                  <b>{fmt(row.withdrawals)}</b>
                                </td>
                                <td className="r">
                                  <DeltaBadge deltaPct={row.deltaPct} inverse />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                {/* CARD 6 — NET GROWTH, STRENGTH & GROWTH % */}
                <Card
                  title={`6 · Net Growth & Strength — ${ng.netGrowth.current >= 0 ? `+${fmt(ng.netGrowth.current)}` : fmt(ng.netGrowth.current)} Net (${ng.growthPct >= 0 ? `+${ng.growthPct}%` : `${ng.growthPct}%`})`}
                  sub="Opening vs. closing student strength and net growth ratio"
                  decision="Keep net enrollment growth positive by pairing admissions conversion with proactive SOS retention."
                >
                  <ScorecardBanner metric={ng.netGrowth} featured />

                  {/* Strength Breakdown */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                      gap: 8,
                      marginBottom: 14,
                    }}
                  >
                    <div
                      style={{
                        background: "var(--surface-2)",
                        border: "1px solid var(--line)",
                        borderRadius: 12,
                        padding: "10px 12px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--ink-2)",
                        }}
                      >
                        Opening Strength
                      </div>
                      <div
                        className="num"
                        style={{
                          fontSize: 19,
                          fontWeight: 800,
                          color: "var(--ink)",
                          marginTop: 4,
                        }}
                      >
                        {fmt(ng.openingStrength)}
                      </div>
                    </div>

                    <div
                      style={{
                        background: "var(--surface-2)",
                        border: "1px solid var(--line)",
                        borderRadius: 12,
                        padding: "10px 12px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--ink-2)",
                        }}
                      >
                        Closing Strength
                      </div>
                      <div
                        className="num"
                        style={{
                          fontSize: 19,
                          fontWeight: 800,
                          color: "var(--good)",
                          marginTop: 4,
                        }}
                      >
                        {fmt(ng.closingStrength)}
                      </div>
                    </div>

                    <div
                      style={{
                        background: "var(--gold-100)",
                        border: "1px solid var(--gold-200)",
                        borderRadius: 12,
                        padding: "10px 12px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--text)",
                        }}
                      >
                        Absolute Change
                      </div>
                      <div
                        className="num"
                        style={{
                          fontSize: 19,
                          fontWeight: 800,
                          color: "var(--b)",
                          marginTop: 4,
                        }}
                      >
                        {ng.absoluteChange >= 0
                          ? `+${fmt(ng.absoluteChange)}`
                          : fmt(ng.absoluteChange)}
                      </div>
                    </div>
                  </div>

                  {/* Growth % Sub-card */}
                  <div
                    className="kpi gold op-scorecard"
                    style={{ padding: "12px 14px", marginBottom: 10, height: "auto" }}
                  >
                    <div className="kpi-top" style={{ marginBottom: 4, minHeight: 0 }}>
                      <span className="kpi-label">Net Strength Growth %</span>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                          flexShrink: 0,
                          marginLeft: "auto",
                        }}
                      >
                        <span className="badge gold num">
                          Prev {ng.prevGrowthPct >= 0 ? `+${ng.prevGrowthPct}%` : `${ng.prevGrowthPct}%`}
                        </span>
                        <InfoTooltip
                          title="Net Strength Growth %"
                          whatItShows={resolveTooltipMeta("Net Strength Growth %").whatItShows}
                          howCalculated={resolveTooltipMeta("Net Strength Growth %").howCalculated}
                          variant="on-dark"
                        />
                      </div>
                    </div>
                    <div className="kpi-value num" style={{ fontSize: 27 }}>
                      {ng.growthPct >= 0 ? `+${ng.growthPct}%` : `${ng.growthPct}%`}
                    </div>
                    <div
                      className="kpi-hint"
                      style={{
                        marginTop: 6,
                        padding: "6px 10px",
                        borderRadius: 8,
                        background: "var(--surface-solid)",
                        border: "1px solid var(--stroke)",
                        color: "var(--a)",
                        fontFamily: "ui-monospace, SFMono-Regular, monospace",
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {ng.formula}
                    </div>
                  </div>

                  <Insight>{ng.note}</Insight>
                </Card>
              </div>
            </div>
          </section>
        </>
      )}

      <p className="footnote">
        <Sparkles size={12} style={{ verticalAlign: "-1px" }} /> NSE Business
        Intelligence · {activeData.meta.refreshRule.toLowerCase()} · Live Data •
        sample data
      </p>
    </>
  );
}

