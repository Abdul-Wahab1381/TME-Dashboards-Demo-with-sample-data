/* Sample rows for Student Strength + Admissions (same shapes the BigQuery queries returned). */
import {
  CAMPUSES, CLASSES, TIERS, SOURCES, classShare, type Campus,
} from "./world";
import {
  addDays, addMonths, admissionSeason, dataTill, iso, jitter, lastDayOfMonth, monthRange, randInt, rng, weighted, ymOf,
} from "./core";

type Row = Record<string, unknown>;

/** First month with history (about 4 school years). */
const START_YM = () => {
  const t = dataTill();
  const y = t.getUTCMonth() + 1 >= 6 ? t.getUTCFullYear() - 3 : t.getUTCFullYear() - 4;
  return `${y}-06`;
};

/** Enrolment of one campus on one day: growth + seasonal bumps (new intake Jun-Aug, leavers Apr-May). */
export function campusStrengthOn(c: Campus, d: Date): number {
  const t = dataTill();
  const yearsAgo = (t.getTime() - d.getTime()) / (365.25 * 86_400_000);
  const m = d.getUTCMonth() + 1;
  const season = [0.99, 1.0, 1.01, 1.0, 0.97, 0.96, 1.03, 1.05, 1.04, 1.03, 1.02, 1.0][m - 1];
  const r = rng(`str-${c.id}-${ymOf(d)}`);
  return Math.max(60, Math.round(c.base * (1 - c.growth * yearsAgo) * season * (0.985 + r() * 0.03)));
}

function strengthDates() {
  const t = dataTill();
  const latest = iso(t);
  const prevDate = addDays(t, -30);
  const months = monthRange(START_YM(), ymOf(t));
  const monthEnds = months.map((ym) => {
    const e = lastDayOfMonth(ym);
    return e > t ? t : e;
  });
  return { latest, prev: iso(prevDate), prevDate, monthEnds };
}

export function sampleStrengthRaw() {
  const { latest, prev, prevDate, monthEnds } = strengthDates();
  const t = dataTill();
  // the days we keep: latest + about 30 days ago + the last day of every month
  const days = new Map<string, Date>();
  for (const e of monthEnds) days.set(iso(e), e);
  days.set(latest, t);
  days.set(prev, prevDate);

  const detail: Row[] = [];
  for (const [d, date] of days) {
    for (const c of CAMPUSES) {
      const total = campusStrengthOn(c, date);
      const r = rng(`det-${c.id}-${d}`);
      for (const k of CLASSES) {
        const v = Math.round(total * classShare(k.w) * jitter(r, 0.06));
        if (v <= 0) continue;
        const nc = d === latest ? Math.round(v * (0.01 + r() * 0.03)) : 0;
        detail.push({ d, c: c.id, k: k.id, t: k.tier, v, nc });
      }
    }
  }

  const daily: Row[] = [];
  for (let i = 59; i >= 0; i--) {
    const date = addDays(t, -i);
    if (date.getUTCDay() === 0) continue;
    for (const c of CAMPUSES) {
      const r = rng(`day-${c.id}-${iso(date)}`);
      daily.push({ d: iso(date), c: c.id, v: Math.round(campusStrengthOn(c, date) * (0.998 + r() * 0.004)) });
    }
  }

  return {
    detail, daily,
    campus: CAMPUSES.map((c) => ({ id: c.id, name: c.name, brand: c.brand, region: c.region, province: c.province })),
    cls: CLASSES.map((c) => ({ id: c.id, name: c.name })),
    tier: TIERS.map((x) => ({ id: x.id, name: x.name })),
    cap: CAMPUSES.filter((c) => c.capacity > 0).map((c) => ({ id: c.id, v: c.capacity })),
    latest, prev,
  };
}

/** Admissions per campus and month: follows enrolment size and the admission season. */
/** Share of a month that has already happened (1 for past months). */
export function monthFraction(ym: string): number {
  const t = dataTill();
  if (ym < ymOf(t)) return 1;
  if (ym > ymOf(t)) return 0;
  return t.getUTCDate() / lastDayOfMonth(ym).getUTCDate();
}
/** Admissions actually recorded so far in that month. */
export const admissionsActual = (c: Campus, ym: string) => Math.round(monthlyAdmissions(c, ym) * monthFraction(ym));

export function monthlyAdmissions(c: Campus, ym: string): number {
  const m = Number(ym.slice(5, 7));
  const r = rng(`adm-${c.id}-${ym}`);
  const yearsAgo = (Number(dataTill().getUTCFullYear()) - Number(ym.slice(0, 4)));
  return Math.max(0, Math.round((c.base / 45) * admissionSeason(m) * (1 - c.growth * yearsAgo * 0.6) * jitter(r, 0.18)));
}

export function sosOf(c: Campus, ym: string): number {
  const r = rng(`sos-${c.id}-${ym}`);
  const mo = Number(ym.slice(5, 7));
  return Math.max(0, Math.round((c.base / 140) * (mo >= 3 && mo <= 5 ? 2.2 : 0.8) * jitter(r, 0.3) * monthFraction(ym)));
}
export function transfersOf(c: Campus, ym: string): { tin: number; tout: number } {
  const r = rng(`tr-${c.id}-${ym}`);
  const f = monthFraction(ym);
  return { tin: Math.round(randInt(r, 0, 3) * f), tout: Math.round(randInt(r, 0, 3) * f) };
}
export const sampleStartYm = START_YM;

export function sampleAdmissionsRaw() {
  const months = monthRange(START_YM(), ymOf(dataTill()));
  const src: Row[] = [];
  const lvl: Row[] = [];
  const sos: Row[] = [];
  const sus: Row[] = [];
  const tr: Row[] = [];
  const targets: Row[] = [];
  const sourceW = [0.26, 0.22, 0.18, 0.12, 0.08, 0.08, 0.06];

  for (const ym of months) {
    const mo = Number(ym.slice(5, 7));
    for (const c of CAMPUSES) {
      const r = rng(`adm-split-${c.id}-${ym}`);
      const total = admissionsActual(c, ym);
      if (total > 0) {
        // by source
        let left = total;
        SOURCES.forEach((so, i) => {
          const v = i === SOURCES.length - 1 ? left : Math.min(left, Math.round(total * sourceW[i] * jitter(r, 0.25)));
          left -= v;
          if (v > 0) src.push({ ym, id: c.id, so, v });
        });
        // by tier + status (a few students already left or are not confirmed yet)
        for (const tier of TIERS) {
          const share = CLASSES.filter((k) => k.tier === tier.id).reduce((a, k) => a + classShare(k.w), 0);
          const v = Math.round(total * share);
          if (v <= 0) continue;
          const sosN = Math.round(v * (0.03 + r() * 0.05));
          const ncN = ym >= addMonths(ymOf(dataTill()), -2) ? Math.round(v * (0.08 + r() * 0.1)) : Math.round(v * 0.01);
          lvl.push({ ym, id: c.id, t: tier.id, st: "SOS", v: sosN });
          lvl.push({ ym, id: c.id, t: tier.id, st: "Non-Confirmed", v: ncN });
          lvl.push({ ym, id: c.id, t: tier.id, st: "Confirmed", v: Math.max(0, v - sosN - ncN) });
        }
      }
      // students leaving (SOS) mostly in Mar-May, suspended a few
      const leave = sosOf(c, ym);
      if (leave > 0) sos.push({ ym, id: c.id, v: leave });
      if (r() < 0.25) sus.push({ ym, id: c.id, v: randInt(r, 1, 3) });
      // transfers
      const { tin, tout } = transfersOf(c, ym);
      if (tin) tr.push({ io: "IN", id: c.id, ym, v: tin });
      if (tout) tr.push({ io: "OUT", id: c.id, ym, v: tout });
      // monthly target = about 105% of the same month a year earlier
      targets.push({ id: c.id, ym, v: Math.round(monthlyAdmissions(c, ym) * 1.05) + 1 });
    }
  }
  // data-quality rows the page reports on
  lvl.push({ ym: "none", id: CAMPUSES[0].id, t: 1, st: "Confirmed", v: 4 });
  lvl.push({ ym: "old", id: CAMPUSES[1].id, t: 2, st: "SOS", v: 120 });
  return { src, lvl, sos, sus, tr, targets };
}
