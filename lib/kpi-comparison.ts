export type KpiComparisonTone = "good" | "bad" | "neutral" | "muted";

export interface KpiComparison {
  badge: string;
  sub?: string;
  tone: KpiComparisonTone;
  direction?: "up" | "down" | "flat";
}

export function buildKpiComparison({
  current,
  previous,
  polarity = "higher-is-better",
  mode,
  unit,
  label,
  periodLabel,
  prevDisplay,
  noPriorLabel = "No prior period",
}: {
  current: number | null | undefined;
  previous: number | null | undefined;
  polarity?: "higher-is-better" | "lower-is-better" | "neutral" | "up" | "down";
  mode?: "pct" | "pts";
  unit?: "pct" | "pts";
  label?: string;
  periodLabel?: string;
  prevDisplay?: string;
  noPriorLabel?: string;
}): KpiComparison {
  const effectiveMode: "pct" | "pts" =
    mode ?? (unit === "pct" || unit === "pts" ? "pts" : "pct");
  const effectivePolarity: "higher-is-better" | "lower-is-better" | "neutral" =
    polarity === "up"
      ? "higher-is-better"
      : polarity === "down"
        ? "lower-is-better"
        : polarity;
  const effectiveLabel = periodLabel ?? label ?? "vs prev period";

  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous) ||
    (effectiveMode === "pct" && previous <= 0)
  ) {
    return {
      badge: noPriorLabel,
      tone: "muted",
      direction: "flat",
    };
  }

  const diff = current - previous;
  const rawDelta =
    effectiveMode === "pct" ? ((current - previous) / previous) * 100 : diff;

  if (!Number.isFinite(rawDelta)) {
    return {
      badge: noPriorLabel,
      tone: "muted",
      direction: "flat",
    };
  }

  const rounded = Number(rawDelta.toFixed(1));
  const direction: "up" | "down" | "flat" =
    Math.abs(rounded) < 0.05 ? "flat" : rounded > 0 ? "up" : "down";
  const sign = rounded > 0 ? "+" : "";
  const suffix = effectiveMode === "pts" ? " pts" : "%";
  const badge = `${sign}${rounded.toFixed(1)}${suffix}`;

  let tone: KpiComparisonTone = "neutral";
  if (direction !== "flat" && effectivePolarity !== "neutral") {
    if (effectivePolarity === "higher-is-better") {
      tone = direction === "up" ? "good" : "bad";
    } else {
      tone = direction === "down" ? "good" : "bad";
    }
  }

  const sub = prevDisplay ? `${effectiveLabel} (${prevDisplay})` : effectiveLabel;

  return {
    badge,
    sub,
    tone,
    direction,
  };
}

