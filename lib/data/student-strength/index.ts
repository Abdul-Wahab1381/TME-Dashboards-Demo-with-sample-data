import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { sampleStrengthRaw } from "@/lib/sample/strength-admissions";
import { packRows, unpackRows, type Packed } from "@/lib/pack";

/*
  Student Strength — live from sample data (Admission_Data.Strength + Campus_Strength_Capacity).
  Looker: page 5 "Strength Insights" of "NSE Admissions Dashboards" (Strength_last_day, Strength_all,
  Closing_strength_of_each_month, Campus_Strength_Capacity), without the email JOIN (it repeats rows).
  The table keeps one full copy per upload day, so a date is always picked: latest day, month ends, 30 days ago.
  Student names and admission numbers are NEVER selected.
  Cost rule: the table has no partitions, so it is read once per refresh in queries below 1 GB; every filter runs in code.
*/

export type StrengthFilters = { region?: string; brand?: string; province?: string; campus?: string; tier?: string; cls?: string };


export type StrengthDetail = { d: string; c: number; k: number; t: number; v: number; nc: number };
type Daily = { d: string; c: number; v: number };
export type StrengthCampus = { id: number; name: string; brand: string; region: string; province: string };
type Cls = { id: number; name: string };

/** Shared with Admissions (current strength, month ends, capacity), so the big table is read once for both. */
export const loadStrengthData = cached("strength-data-1", async () => {
  const { detail, daily, campus, cls, tier, cap, latest, prev } = sampleStrengthRaw();
  const meta = [{ d: latest, p: prev }];
  return {
    detail: packRows(detail, ["d"], ["c", "k", "t", "v", "nc"]),
    daily: packRows(daily, ["d"], ["c", "v"]),
    campus: campus.map((r): StrengthCampus => ({ id: n(r.id), name: s(r.name), brand: s(r.brand), region: s(r.region), province: s(r.province) })),
    cls: cls.map((r): Cls => ({ id: n(r.id), name: s(r.name) })),
    tier: tier.map((r): Cls => ({ id: n(r.id), name: s(r.name) })),
    cap: cap.map((r) => ({ id: n(r.id), v: n(r.v) })),
    latest: s(meta[0]?.d, ""),
    prev: s(meta[0]?.p, ""),
  };
}, { compress: true });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const uniq = (xs: string[]) => [...new Set(xs)].filter((x) => x && x !== "Unknown").sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

export async function getStrengthView(f: StrengthFilters) {
  const raw = await loadStrengthData();
  if (!raw || !raw.latest) return null;
  const region = opt(f.region), brand = opt(f.brand), province = opt(f.province), campus = opt(f.campus), tier = opt(f.tier), cls = opt(f.cls);
  const campusById = new Map(raw.campus.map((c) => [c.id, c]));
  const clsName = new Map(raw.cls.map((c) => [c.id, c.name]));
  const tierName = new Map(raw.tier.map((c) => [c.id, c.name]));
  const capById = new Map(raw.cap.map((c) => [c.id, c.v]));
  const campusOk = (id: number) => {
    const c = campusById.get(id);
    return Boolean(c) && (!region || c!.region === region) && (!brand || c!.brand === brand) && (!province || c!.province === province) && (!campus || c!.name === campus);
  };
  const levelFilter = Boolean(tier || cls);
  const all = unpackRows<StrengthDetail>(raw.detail as Packed);
  const rows = all.filter((r) => campusOk(r.c) && (!tier || tierName.get(r.t) === tier) && (!cls || clsName.get(r.k) === cls));
  const total = (d: string) => rows.reduce((a, r) => a + (r.d === d ? r.v : 0), 0);
  const now = rows.filter((r) => r.d === raw.latest);
  const before = rows.filter((r) => r.d === raw.prev);

  const group = (rs: StrengthDetail[], key: (r: StrengthDetail) => string) => {
    const m = new Map<string, number>();
    for (const r of rs) m.set(key(r), (m.get(key(r)) ?? 0) + r.v);
    return m;
  };
  // current students per value, with the same value 30 days ago
  const split = (key: (r: StrengthDetail) => string) => {
    const a = group(now, key), b = group(before, key);
    return [...a].map(([name, value]) => ({ name, value, before: b.get(name) ?? 0 })).sort((x, y) => y.value - x.value);
  };
  const camp = (r: StrengthDetail) => campusById.get(r.c);

  const campNow = new Map<number, number>();
  for (const r of now) campNow.set(r.c, (campNow.get(r.c) ?? 0) + r.v);
  const campPrev = new Map<number, number>();
  for (const r of before) campPrev.set(r.c, (campPrev.get(r.c) ?? 0) + r.v);
  const campuses = [...campNow].map(([id, strength]) => {
    const c = campusById.get(id)!;
    return { id, campus: c.name, brand: c.brand, region: c.region, province: c.province, strength, before: campPrev.get(id) ?? 0, capacity: capById.get(id) ?? 0 };
  }).sort((a, b) => b.strength - a.strength);
  // seats filled: only campuses that have a capacity record, and only when no class / level filter is on
  const withCap = levelFilter ? [] : campuses.filter((c) => c.capacity > 0);

  const monthEnds = [...new Set(all.map((r) => r.d))].sort();
  const lastOfMonth = new Map<string, string>();
  for (const d of monthEnds) lastOfMonth.set(d.slice(0, 7), d);
  const closing = [...lastOfMonth.values()].sort().map((d) => ({ month: label(d), strength: total(d) }));

  const daily = levelFilter ? [] : (() => {
    const m = new Map<string, number>();
    for (const r of unpackRows<Daily>(raw.daily as Packed)) if (campusOk(r.c)) m.set(r.d, (m.get(r.d) ?? 0) + r.v);
    return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ day: `${d.slice(8, 10)} ${MONTHS[Number(d.slice(5, 7)) - 1]}`, strength: v }));
  })();

  const allNow = all.filter((r) => r.d === raw.latest);
  const liveCampuses = [...new Set(allNow.map((r) => r.c))].map((id) => campusById.get(id)!).filter(Boolean);
  return {
    meta: { dataTill: raw.latest, prevDate: raw.prev, levelFilter },
    options: {
      region: uniq(liveCampuses.map((c) => c.region)), brand: uniq(liveCampuses.map((c) => c.brand)), province: uniq(liveCampuses.map((c) => c.province)),
      campus: [...liveCampuses].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ c: c.name, b: c.brand, r: c.region, p: c.province })),
      tier: uniq(allNow.map((r) => tierName.get(r.t) ?? "")), cls: uniq(allNow.map((r) => clsName.get(r.k) ?? "")),
    },
    totals: {
      strength: now.reduce((a, r) => a + r.v, 0),
      before: before.reduce((a, r) => a + r.v, 0),
      nonConfirmed: now.reduce((a, r) => a + r.nc, 0),
      campuses: campuses.length,
      classes: new Set(now.map((r) => r.k)).size,
      capacity: withCap.reduce((a, c) => a + c.capacity, 0),
      strengthWithCap: withCap.reduce((a, c) => a + c.strength, 0),
      capCampuses: withCap.length,
      noCapCampuses: levelFilter ? 0 : campuses.length - withCap.length,
      overCap: withCap.filter((c) => c.strength > c.capacity).length,
    },
    closing,
    daily,
    byBrand: split((r) => camp(r)?.brand ?? "Unknown"),
    byRegion: split((r) => camp(r)?.region ?? "Unknown"),
    byProvince: split((r) => camp(r)?.province ?? "Unknown"),
    byTier: split((r) => tierName.get(r.t) ?? "Unknown"),
    byClass: split((r) => clsName.get(r.k) ?? "Unknown"),
    campuses,
  };
}

export type StrengthView = NonNullable<Awaited<ReturnType<typeof getStrengthView>>>;
