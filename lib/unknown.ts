/*
  Global "Unknown" fallback.
  A missing region, province, brand, city, campus etc. must show as "Unknown",
  never as a guessed default ("NR", "Punjab", "NSE", "Islamabad"...), so bad source data stays visible.
*/
export const UNKNOWN = "Unknown";

/** A data-quality note shown on a dashboard (see components/ui/DataNotice). */
export type DataNote = { tone: "info" | "warn"; text: string };

/** First non-empty value (trimmed), else "Unknown". */
export function known(...vals: unknown[]): string {
  for (const v of vals) {
    if (v === null || v === undefined) continue;
    const t = String(v).trim();
    if (t) return t;
  }
  return UNKNOWN;
}

/** How many rows have "Unknown" in at least one of the given fields. */
export function countUnknown<T>(rows: readonly T[], fields: readonly (keyof T)[]): number {
  let c = 0;
  for (const r of rows) if (fields.some((f) => r[f] === UNKNOWN)) c++;
  return c;
}

/** Note for rows whose region / province / brand etc. is missing in the source data (null when there are none). */
export function unknownNote(count: number, total: number, what: string, fields: string): DataNote | null {
  if (count <= 0) return null;
  const share = total > 0 ? ` (${((count / total) * 100).toFixed(1)}%)` : "";
  return { tone: "warn", text: `${count.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} ${what}${share} have no ${fields} in the source data and are shown as "Unknown".` };
}

/** Drops null notes. */
export const notes = (...xs: (DataNote | null | undefined | false)[]): DataNote[] => xs.filter(Boolean) as DataNote[];
