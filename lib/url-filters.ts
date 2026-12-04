import {
  computePresetDates,
  detectActiveDatePreset,
  type QuickDatePresetId,
} from "@/lib/date-presets";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(val?: string | null): val is string {
  if (!val || !ISO_DATE_RE.test(val.trim())) return false;
  const d = new Date(`${val.trim()}T00:00:00Z`);
  return !Number.isNaN(d.getTime());
}

export function pickValidOption<T extends string>(
  raw: string | undefined | null,
  allowed: readonly T[],
): T | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return allowed.find((item) => item === trimmed);
}

export function replaceUrlParams(
  entries: Record<string, string | undefined | null>,
): void {
  if (typeof window === "undefined") return;
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(entries)) {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      qs.set(key, String(val).trim());
    }
  }
  const query = qs.toString();
  const nextUrl = query
    ? `${window.location.pathname}?${query}`
    : window.location.pathname;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl !== currentUrl) {
    window.history.replaceState(null, "", nextUrl);
  }
}

export function buildDateUrlEntries({
  startDate,
  endDate,
  defaultRange,
  fullRange,
}: {
  startDate?: string;
  endDate?: string;
  defaultRange: { startDate: string; endDate: string };
  fullRange: { startDate: string; endDate: string };
}): {
  preset?: string;
  startDate?: string;
  endDate?: string;
} {
  const s = startDate || defaultRange.startDate;
  const e = endDate || defaultRange.endDate;
  if (s === defaultRange.startDate && e === defaultRange.endDate) {
    return {};
  }
  const detected = detectActiveDatePreset(s, e, fullRange.endDate, fullRange);
  if (detected !== "custom") {
    return { preset: detected };
  }
  return {
    startDate: s,
    endDate: e,
  };
}

export function resolveInitialDateRange({
  spStart,
  spEnd,
  spPreset,
  fullRange,
  defaultPreset = "all",
}: {
  spStart?: string | null;
  spEnd?: string | null;
  spPreset?: string | null;
  fullRange: { startDate: string; endDate: string };
  defaultPreset?: Exclude<QuickDatePresetId, "custom">;
}): {
  startDate: string;
  endDate: string;
  hasExplicitUrlDate: boolean;
} {
  const validStart = isValidIsoDate(spStart) ? spStart.trim() : undefined;
  const validEnd = isValidIsoDate(spEnd) ? spEnd.trim() : undefined;
  if (validStart || validEnd) {
    let s = validStart ?? fullRange.startDate;
    let e = validEnd ?? fullRange.endDate;
    if (s && e && s > e) {
      const tmp = s;
      s = e;
      e = tmp;
    }
    return { startDate: s, endDate: e, hasExplicitUrlDate: true };
  }

  const validPresets: Exclude<QuickDatePresetId, "custom">[] = [
    "last7",
    "last30",
    "mtd",
    "ytd",
    "all",
  ];
  const preset = validPresets.find((p) => p === spPreset?.trim());
  if (preset) {
    const r = computePresetDates(preset, fullRange.endDate, fullRange);
    return { ...r, hasExplicitUrlDate: true };
  }

  const defRange = computePresetDates(
    defaultPreset,
    fullRange.endDate,
    fullRange,
  );
  return { ...defRange, hasExplicitUrlDate: false };
}

