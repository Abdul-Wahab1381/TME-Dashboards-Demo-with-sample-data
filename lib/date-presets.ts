export type QuickDatePresetId =
  | "last7"
  | "last30"
  | "mtd"
  | "ytd"
  | "all"
  | "custom";

export interface DateRange {
  startDate: string;
  endDate: string;
}

function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseAnchorDate(raw?: string | null): Date {
  if (raw) {
    const clean = String(raw).trim();
    const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const dt = new Date(
        Date.UTC(
          Number(isoMatch[1]),
          Number(isoMatch[2]) - 1,
          Number(isoMatch[3]),
        ),
      );
      if (!Number.isNaN(dt.getTime())) return dt;
    }
    const parsed = new Date(clean);
    if (!Number.isNaN(parsed.getTime())) {
      return new Date(
        Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()),
      );
    }
  }
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function computePresetDates(
  preset: Exclude<QuickDatePresetId, "custom">,
  anchorIso?: string | null,
  defaultRange?: DateRange,
): DateRange {
  if (preset === "all" && defaultRange?.startDate && defaultRange?.endDate) {
    return {
      startDate: defaultRange.startDate,
      endDate: defaultRange.endDate,
    };
  }
  const anchor = parseAnchorDate(anchorIso || defaultRange?.endDate);
  const endDate = toIsoDate(anchor);

  if (preset === "last7") {
    const start = new Date(anchor);
    start.setUTCDate(start.getUTCDate() - 6);
    return { startDate: toIsoDate(start), endDate };
  }
  if (preset === "last30") {
    const start = new Date(anchor);
    start.setUTCDate(start.getUTCDate() - 29);
    return { startDate: toIsoDate(start), endDate };
  }
  if (preset === "mtd") {
    const start = new Date(
      Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1),
    );
    return { startDate: toIsoDate(start), endDate };
  }
  if (preset === "ytd") {
    const start = new Date(Date.UTC(anchor.getUTCFullYear(), 0, 1));
    return { startDate: toIsoDate(start), endDate };
  }
  return {
    startDate:
      defaultRange?.startDate ??
      toIsoDate(new Date(Date.UTC(anchor.getUTCFullYear(), 0, 1))),
    endDate: defaultRange?.endDate ?? endDate,
  };
}

export function detectActiveDatePreset(
  startDate?: string,
  endDate?: string,
  anchorIso?: string | null,
  defaultRange?: DateRange,
): QuickDatePresetId {
  if (!startDate || !endDate) return "all";
  const presets: Exclude<QuickDatePresetId, "custom">[] = [
    "last7",
    "last30",
    "mtd",
    "ytd",
    "all",
  ];
  for (const p of presets) {
    const r = computePresetDates(p, anchorIso, defaultRange);
    if (r.startDate === startDate && r.endDate === endDate) {
      return p;
    }
  }
  return "custom";
}

