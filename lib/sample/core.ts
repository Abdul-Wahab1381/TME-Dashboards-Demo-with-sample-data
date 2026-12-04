/*
  Sample-data helpers: a seeded random generator (same numbers on every run) and small date utilities.
  Dates are anchored to "today", so the dashboards always look current.
*/

export function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: small, fast, deterministic. */
export function rng(seed: string | number): () => number {
  let a = typeof seed === "number" ? seed >>> 0 : hashSeed(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rand = () => number;
export const randInt = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
export const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
export function weighted<T>(r: Rand, items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((a, [, w]) => a + w, 0);
  let x = r() * total;
  for (const [v, w] of items) {
    x -= w;
    if (x <= 0) return v;
  }
  return items[items.length - 1][0];
}
/** Roughly normal noise around 1 (e.g. spread 0.1 = +/-10%). */
export const jitter = (r: Rand, spread: number) => 1 + (r() + r() + r() - 1.5) * (2 * spread) / 1.5;

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function today(): Date {
  const n = new Date();
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
}
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const ymOf = (d: Date) => d.toISOString().slice(0, 7);
export const isoTs = (d: Date, hh = 9, mm = 0) => `${iso(d)}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`;
/** Newest data day: yesterday. */
export const dataTill = () => addDays(today(), -1);

export function addMonths(ym: string, k: number): string {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7)) - 1 + k;
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, "0")}`;
}
export function monthRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m);
  return out;
}
export const lastDayOfMonth = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0));

/** Days in the school year: closed on Sundays and in a summer break (mid Jun to end Jul). */
export function isSchoolDay(d: Date): boolean {
  if (d.getUTCDay() === 0) return false;
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  if (m === 7) return false;
  if (m === 6 && day >= 15) return false;
  return true;
}

/** Seasonality for admissions: strong in Mar-Apr and Jun-Aug, quiet in Nov-Jan. */
export function admissionSeason(month1to12: number): number {
  return [0.55, 0.6, 1.5, 1.7, 1.1, 1.3, 1.6, 1.35, 0.8, 0.6, 0.5, 0.45][month1to12 - 1];
}

/** Academic year start (Jun-May): "2025-2026" for any month between Jun 2025 and May 2026. */
export function academicYear(ym: string): string {
  const y = Number(ym.slice(0, 4));
  return Number(ym.slice(5, 7)) >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}
