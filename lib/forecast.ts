export type ForecastUnitType = "currency" | "percent" | "count";
export type ForecastStatus = "On Track" | "Watch Pace" | "At Risk" | "Trend only";
export type ForecastTone = "good" | "warn" | "bad" | "neutral";

export interface ForecastPoint {
  label: string;
  value: number;
}

export interface ComputeSeriesForecastOptions {
  points: ForecastPoint[];
  metricName: string;
  unitType: ForecastUnitType;
  higherIsBetter: boolean;
  targetValue?: number;
  nextPeriodLabel?: string;
  currencyPrefix?: string;
  allowNegative?: boolean;
  /** When the data has no real time series, show this reason instead of a forecast. */
  unavailableReason?: string;
  /** How many of the latest periods to use (default 6). */
  window?: number;
  /** The measure is neither good nor bad when it moves (e.g. payroll size): show the trend, no status. */
  neutral?: boolean;
}

export interface ForecastUnavailable {
  available: false;
  metricName: string;
  reason: string;
  formulaExplanation: string;
}

export interface ForecastAvailable {
  available: true;
  metricName: string;
  unitType: ForecastUnitType;
  higherIsBetter: boolean;
  status: ForecastStatus;
  tone: ForecastTone;
  periodsUsed: number;
  latestLabel: string;
  latestValue: number;
  latestFormatted: string;
  trailingAvg: number;
  trailingAvgFormatted: string;
  nextPeriodLabel: string;
  projectedValue: number;
  projectedFormatted: string;
  deltaPct: number;
  deltaFormatted: string;
  targetValue?: number;
  targetNote?: string;
  takeaway: string;
  formulaExplanation: string;
  /** Short method name shown on the card. */
  method: string;
}

export type SeriesForecastResult = ForecastAvailable | ForecastUnavailable;

function formatValue(
  value: number,
  unitType: ForecastUnitType,
  currencyPrefix = "PKR",
): string {
  if (!Number.isFinite(value)) return "0";
  if (unitType === "percent") {
    return `${value.toFixed(1)}%`;
  }
  if (unitType === "currency") {
    const abs = Math.abs(value);
    const sign = value < 0 ? "-" : "";
    if (abs >= 1_000_000_000) {
      return `${sign}${currencyPrefix} ${(abs / 1_000_000_000).toFixed(2)}B`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${currencyPrefix} ${(abs / 1_000_000).toFixed(2)}M`;
    }
    if (abs >= 1_000) {
      return `${sign}${currencyPrefix} ${(abs / 1_000).toFixed(1)}K`;
    }
    return `${sign}${currencyPrefix} ${Math.round(abs).toLocaleString("en-US")}`;
  }
  return Math.round(value).toLocaleString("en-US");
}

export function computeSeriesForecast({
  points,
  metricName,
  unitType,
  higherIsBetter,
  targetValue,
  nextPeriodLabel = "Next Period",
  currencyPrefix = "PKR",
  allowNegative = false,
  unavailableReason,
  window: windowSize = 6,
  neutral = false,
}: ComputeSeriesForecastOptions): SeriesForecastResult {
  const formulaExplanation =
    "Calculated using ordinary least-squares linear trend and trailing multi-period run-rate (up to the last 6 complete periods) from live filtered sample data records. A period that is still running is left out.";

  if (unavailableReason) {
    return { available: false, metricName, reason: unavailableReason, formulaExplanation };
  }

  const valid = (points ?? []).filter(
    (p) =>
      p &&
      typeof p.label === "string" &&
      p.label.trim().length > 0 &&
      typeof p.value === "number" &&
      Number.isFinite(p.value),
  );

  if (valid.length < 2) {
    return {
      available: false,
      metricName,
      reason:
        "Select a wider date range (at least 2 periods) to generate a pace forecast.",
      formulaExplanation,
    };
  }

  const window = valid.slice(-windowSize);
  const n = window.length;
  const values = window.map((p) => p.value);
  const latest = window[n - 1];

  const sumY = values.reduce((a, b) => a + b, 0);
  const trailingAvg = sumY / n;

  // Ordinary least-squares linear regression over x = 0 .. n-1
  const meanX = (n - 1) / 2;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    num += dx * (values[i] - trailingAvg);
    den += dx * dx;
  }
  const slope = den > 0 ? num / den : 0;
  const intercept = trailingAvg - slope * meanX;
  let projected = intercept + slope * n;

  if (!allowNegative && projected < 0) projected = 0;
  if (unitType === "percent") {
    projected = Math.max(0, Math.min(100, projected));
  }

  const baseline = Math.abs(trailingAvg) > 1e-6 ? trailingAvg : latest.value;
  let rawDeltaPct = 0;
  if (Math.abs(baseline) > 1e-6) {
    rawDeltaPct = ((projected - baseline) / Math.abs(baseline)) * 100;
  } else if (projected > 0) {
    rawDeltaPct = 100;
  } else if (projected < 0) {
    rawDeltaPct = -100;
  }
  const deltaPct = Number(
    Math.max(-999, Math.min(999, Number.isFinite(rawDeltaPct) ? rawDeltaPct : 0)).toFixed(1),
  );

  // Polarity-aware classification
  const favorableDrift = higherIsBetter ? deltaPct : -deltaPct;
  let status: ForecastStatus = "Watch Pace";
  let tone: ForecastTone = "warn";
  if (favorableDrift >= 1.0) {
    status = "On Track";
    tone = "good";
  } else if (favorableDrift < -5.0) {
    status = "At Risk";
    tone = "bad";
  }
  // Mixed signal: the line points one way but the latest complete period moved the other way
  // (e.g. +62% "On Track" although the latest year is below the year before). Say Watch Pace then.
  const before = window[n - 2].value;
  const lastMove = latest.value - before;
  const lastMoveBad = higherIsBetter ? lastMove < 0 : lastMove > 0;
  const clearMove = Math.abs(lastMove) > Math.abs(before) * 0.02;
  // and the other way round: not "At Risk" when the latest complete period clearly improved
  if (clearMove && ((status === "On Track" && lastMoveBad) || (status === "At Risk" && !lastMoveBad))) {
    status = "Watch Pace";
    tone = "warn";
  }
  if (neutral) {
    status = "Trend only";
    tone = "neutral";
  }

  const latestFormatted = formatValue(latest.value, unitType, currencyPrefix);
  const trailingAvgFormatted = formatValue(trailingAvg, unitType, currencyPrefix);
  const projectedFormatted = formatValue(projected, unitType, currencyPrefix);
  const deltaSign = deltaPct > 0 ? "+" : "";
  const deltaFormatted = `${deltaSign}${deltaPct.toFixed(1)}%`;

  let targetNote: string | undefined;
  if (
    targetValue !== undefined &&
    Number.isFinite(targetValue) &&
    targetValue > 0
  ) {
    const pctOfTarget = (projected / targetValue) * 100;
    const targetFmt = formatValue(targetValue, unitType, currencyPrefix);
    targetNote = `${pctOfTarget.toFixed(0)}% of ${targetFmt} target`;
  }

  const directionWord =
    Math.abs(deltaPct) < 1.0
      ? "holding steady near"
      : deltaPct > 0
        ? `trending up ${deltaFormatted} vs`
        : `trending down ${deltaFormatted} vs`;

  const actionPhrase =
    status === "Trend only"
      ? "this shows size, not good or bad performance."
      : status === "On Track"
      ? "current momentum is favorable."
      : status === "Watch Pace"
        ? "monitor closely to keep pace aligned."
        : "early intervention is recommended to reverse the drift.";

  const takeaway = `${metricName} is projected at ${projectedFormatted} (${nextPeriodLabel}), ${directionWord} the ${n}-period average (${trailingAvgFormatted}) — ${actionPhrase}`;

  return {
    available: true,
    metricName,
    unitType,
    higherIsBetter,
    status,
    tone,
    periodsUsed: n,
    latestLabel: latest.label,
    latestValue: latest.value,
    latestFormatted,
    trailingAvg,
    trailingAvgFormatted,
    nextPeriodLabel,
    projectedValue: projected,
    projectedFormatted,
    deltaPct,
    deltaFormatted,
    targetValue,
    targetNote,
    takeaway,
    formulaExplanation,
    method: "Straight-line trend of complete periods",
  };
}


export interface SeasonalForecastOptions {
  /** Months in order, e.g. Jun..May of the academic year. */
  labels: string[];
  /** This year's values per month (0 for months not reached yet). */
  current: number[];
  /** Same months one year earlier. */
  previous: number[];
  /** Index of the month that is still running (partial), or -1 if none. */
  runningIndex: number;
  metricName: string;
  higherIsBetter: boolean;
}

/*
  Seasonal forecast for monthly series with a strong yearly pattern (admissions peak in Aug).
  A straight line through the last 6 months would wrongly predict a collapse after the peak, so:
  projected month = same month last year x (this year's completed months / same months last year).
*/
export function computeSeasonalForecast({
  labels, current, previous, runningIndex, metricName, higherIsBetter,
}: SeasonalForecastOptions): SeriesForecastResult {
  const formulaExplanation =
    "Seasonal pace: the next month is last year's same month multiplied by this year's pace (completed months this year divided by the same months last year). A running, unfinished month is not counted in the pace.";
  const lastWithData = current.reduce((acc, v, i) => (v > 0 ? i : acc), -1);
  const lastComplete = runningIndex >= 0 && runningIndex === lastWithData ? lastWithData - 1 : lastWithData;
  const target = lastComplete + 1;
  if (lastComplete < 0 || target >= labels.length) {
    return { available: false, metricName, reason: "Not enough completed months in this year to project the next one.", formulaExplanation };
  }
  const cur = current.slice(0, lastComplete + 1).reduce((a, b) => a + b, 0);
  const prev = previous.slice(0, lastComplete + 1).reduce((a, b) => a + b, 0);
  if (prev <= 0 || previous[target] <= 0) {
    return { available: false, metricName, reason: "Last year has no data for these months, so a seasonal projection is not possible.", formulaExplanation };
  }
  const pace = cur / prev;
  const projected = Math.round(previous[target] * pace);
  const deltaPct = Number(((pace - 1) * 100).toFixed(1));
  const favorable = higherIsBetter ? deltaPct : -deltaPct;
  const status: ForecastStatus = favorable >= 1 ? "On Track" : favorable < -5 ? "At Risk" : "Watch Pace";
  const tone: ForecastTone = status === "On Track" ? "good" : status === "At Risk" ? "bad" : "warn";
  const fmtN = (v: number) => Math.round(v).toLocaleString("en-US");
  const months = lastComplete + 1;
  return {
    available: true,
    metricName,
    unitType: "count",
    higherIsBetter,
    status,
    tone,
    periodsUsed: months,
    latestLabel: labels[lastComplete],
    latestValue: current[lastComplete],
    latestFormatted: fmtN(current[lastComplete]),
    trailingAvg: cur / months,
    trailingAvgFormatted: fmtN(cur / months),
    nextPeriodLabel: `${labels[target]} (seasonal)`,
    projectedValue: projected,
    projectedFormatted: fmtN(projected),
    deltaPct,
    deltaFormatted: `${deltaPct > 0 ? "+" : ""}${deltaPct.toFixed(1)}%`,
    targetNote: `pace vs the same ${months === 1 ? "period" : `${months} periods`} last year`,
    takeaway: `${metricName}: ${labels[target]} is projected at ${fmtN(projected)} (last year ${fmtN(previous[target])}), because this year is running ${deltaPct >= 0 ? "ahead of" : "behind"} last year by ${Math.abs(deltaPct).toFixed(1)}% over the same ${months} completed ${months === 1 ? "period" : "periods"}.`,
    formulaExplanation,
    method: "Same period last year × this year's pace",
  };
}
/**
 * Sum a daily series into blocks of `size` days, counted back from the latest day, and drop the
 * oldest block if it is incomplete. Day-to-day counts swing a lot (weekends, holidays, late entries),
 * so a line through single days can predict 0; block totals are stable.
 */
export function blockPoints(points: ForecastPoint[], size: number): ForecastPoint[] {
  const out: ForecastPoint[] = [];
  for (let end = points.length; end - size >= 0; end -= size) {
    const block = points.slice(end - size, end);
    out.unshift({ label: `${block[0].label} – ${block[block.length - 1].label}`, value: block.reduce((a, p) => a + p.value, 0) });
  }
  return out;
}

/** Sum a monthly series labelled like "Sep 2019" into calendar years, leaving out the running year. */
export function yearlyPoints(points: ForecastPoint[], currentYear = new Date().getFullYear()): ForecastPoint[] {
  const byYear = new Map<number, number>();
  for (const p of points) {
    const y = Number((/(19|20)\d{2}/.exec(p.label) ?? [])[0]);
    if (y && y < currentYear) byYear.set(y, (byYear.get(y) ?? 0) + p.value);
  }
  return [...byYear.entries()].sort((a, b) => a[0] - b[0]).map(([y, v]) => ({ label: String(y), value: v }));
}
/** Calendar parts in Pakistan time (the server runs in UTC). */
export function pkNow(now: Date = new Date()): { year: number; month: number; day: number; ym: string } {
  const d = new Date(now.getTime() + 5 * 3600 * 1000);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), ym: d.toISOString().slice(0, 7) };
}

const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Dec 2026", "Dec 26", "Dec", "2026-12" -> { month, year? } */
function parseMonthLabel(label: string): { month: number; year?: number } | null {
  const iso = /^(\d{4})-(\d{2})$/.exec(label.trim());
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]) };
  const m = /^([A-Za-z]{3})[A-Za-z]*[\s-]*(\d{4}|\d{2})?$/.exec(label.trim());
  const month = m ? MON.indexOf(m[1].toLowerCase()) + 1 : 0;
  if (!m || month === 0) return null;
  return { month, year: m[2] ? (m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2])) : undefined };
}

/** True when a month label is the month that is still running (or a later one, e.g. advance billing). */
export function isRunningMonth(label: string, now: Date = new Date()): boolean {
  const p = parseMonthLabel(label);
  if (!p) return false;
  const c = pkNow(now);
  if (p.year === undefined) return p.month === c.month;
  return p.year > c.year || (p.year === c.year && p.month >= c.month);
}

/** Drop the trailing month(s) that are not complete yet, so a forecast never reads a part-month as a drop. */
export function completeMonths(points: ForecastPoint[], now: Date = new Date()): ForecastPoint[] {
  const out = [...points];
  // labels without a year: next month's advance billing can sit after the running month
  const last = out[out.length - 1];
  const prev = out[out.length - 2];
  const p = last ? parseMonthLabel(last.label) : null;
  if (p && p.year === undefined && prev && isRunningMonth(prev.label, now) && p.month === (pkNow(now).month % 12) + 1) out.pop();
  while (out.length && isRunningMonth(out[out.length - 1].label, now)) out.pop();
  return out;
}

/** Month a dashboard opens on: the newest, or in the first week of a month the last complete one. `months` is newest first (YYYY-MM). */
export function startMonth(months: string[], now: Date = new Date()): string {
  const newest = months[0] ?? "";
  return isMonthJustStarted(now) ? months.find((m) => m < pkNow(now).ym) ?? newest : newest;
}

/** In the first week of a month the running month has too little data to open a dashboard on. */
export function isMonthJustStarted(now: Date = new Date()): boolean {
  return pkNow(now).day <= 7;
}
