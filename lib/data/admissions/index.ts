import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { sampleAdmissionsRaw } from "@/lib/sample/strength-admissions";
import { loadStrengthData, type StrengthDetail } from "@/lib/data/student-strength";
import { packRows, unpackRows, type Packed } from "@/lib/pack";

/*
  NSE Admissions — live from sample data (same logic as the Looker data sources, without the email JOIN).
  Tables: Admission_Data.Total_Admissions, Strength, Total_SOS, Suspended, Transfer_In_Out, Admission_Targets, Campus_Strength_Capacity.
  Rules copied from Looker:
   - latest upload only (Uploaded_At = MAX), admissions/SOS from 2021-01-01
   - academic period: month >= 6 -> "Y-(Y+1)", else "(Y-1)-Y"
   - admission term: months 6-12 = 1st Term, 1-5 = 2nd Term
*/

export type AdmFilters = { period?: string; region?: string; brand?: string; campus?: string };
export type NV = { name: string; value: number };

/** Academic year (Jun-May) of a YYYY-MM month. */
const periodOf = (ym: string) => { const y = Number(ym.slice(0, 4)); return Number(ym.slice(5, 7)) >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };

/*
  Cost rule: Total_Admissions (16.6M rows) and Strength (9M rows) have no partitions, so every query reads whole
  columns. The page used to run 16 queries per year and per filter (about 5.3 GB a view, one of them 1.15 GB).
  Now small aggregates by CampusID are read once, cached, and year + filters run in code. Campus name, brand and
  region come from the Strength data (checked: every CampusID has the same ones in all tables).
*/
type Src = { ym: string; id: number; so: string; v: number };
type Lvl = { ym: string; id: number; t: number; st: string; v: number };
type Mov = { ym: string; id: number; v: number };
type Tr = Mov & { io: string };

const loadData = cached("adm-data-1", async () => {
  const { src, lvl, sos, sus, tr, targets } = sampleAdmissionsRaw();
  return {
    src: packRows(src, ["ym", "so"], ["id", "v"]), lvl: packRows(lvl, ["ym", "st"], ["id", "t", "v"]),
    sos: packRows(sos, ["ym"], ["id", "v"]), sus: packRows(sus, ["ym"], ["id", "v"]),
    tr: packRows(tr, ["io", "ym"], ["id", "v"]), targets: packRows(targets, ["ym"], ["id", "v"]),
  };
}, { compress: true });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`;
const sum = (rows: Record<string, unknown>[], k = "v") => rows.reduce((a, r) => a + n(r[k]), 0);

const count = <T extends { v: number }>(rows: T[], key: (r: T) => string) => {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + r.v);
  return [...m].map(([name, value]) => ({ name, value })).sort((x, y) => y.value - x.value);
};

export async function getAdmissionsView(f: AdmFilters) {
  const [data, str] = await Promise.all([loadData(), loadStrengthData()]);
  if (!data || !str) return null;
  const src = unpackRows<Src>(data.src as Packed);
  const lvl = unpackRows<Lvl>(data.lvl as Packed);
  const detail = unpackRows<StrengthDetail>(str.detail as Packed);
  const campusById = new Map(str.campus.map((c) => [c.id, c]));
  const tierName = new Map(str.tier.map((t) => [t.id, t.name]));
  const live = new Set(detail.filter((r) => r.d === str.latest).map((r) => r.c)); // campuses with students now
  const liveCampuses = [...live].map((id) => campusById.get(id)!).sort((x, y) => (x.name < y.name ? -1 : 1));
  const options = {
    region: [...new Set(liveCampuses.map((c) => c.region))].sort(),
    brand: [...new Set(liveCampuses.map((c) => c.brand))].sort(),
    campus: liveCampuses.map((c) => ({ c: c.name, b: c.brand, r: c.region })),
    period: [...new Set(src.map((r) => periodOf(r.ym)))].sort().reverse(),
    dataTill: str.latest,
    noDate: lvl.reduce((x, r) => x + (r.ym === "none" ? r.v : 0), 0),
  };
  const period = f.period && options.period.includes(f.period) ? f.period : options.period[0];
  if (!period) return null;

  const region = opt(f.region), brand = opt(f.brand), campus = opt(f.campus);
  const anyPlace = Boolean(region || brand || campus);
  const ok = (id: number) => {
    if (!anyPlace) return true;
    const c = campusById.get(id);
    return Boolean(c) && (!region || c!.region === region) && (!brand || c!.brand === brand) && (!campus || c!.name === campus);
  };
  const inYear = (r: { ym: string }) => periodOf(r.ym) === period;
  const srcOk = src.filter((r) => ok(r.id));
  const srcYear = srcOk.filter(inYear);
  const lvlYear = lvl.filter((r) => r.ym !== "none" && r.ym !== "old" && ok(r.id) && inYear(r));
  const sosOk = unpackRows<Mov>(data.sos as Packed).filter((r) => ok(r.id));
  const byId = (rows: { id: number; v: number }[]) => { const m = new Map<number, number>(); for (const r of rows) m.set(r.id, (m.get(r.id) ?? 0) + r.v); return m; };
  const place = (id: number) => { const c = campusById.get(id); return { c: c?.name, b: c?.brand, r: c?.region }; };
  const admSos = byId(lvlYear.filter((r) => r.st === "SOS"));
  const strOk = detail.filter((r) => ok(r.c));
  const lastOfMonth = new Map<string, string>();
  for (const d of [...new Set(detail.map((r) => r.d))].sort()) lastOfMonth.set(d.slice(0, 7), d);
  const raw = {
    month: count(srcOk, (r) => r.ym).map((r) => ({ ym: r.name, period: periodOf(r.name), v: r.value })).sort((x, y) => x.ym.localeCompare(y.ym)),
    byCampus: [...byId(srcYear)].map(([id, v]) => ({ id, ...place(id), v, sos: admSos.get(id) ?? 0 })),
    tier: count(lvlYear, (r) => tierName.get(r.t) ?? "Unknown"),
    source: count(srcYear, (r) => r.so),
    status: count(lvlYear, (r) => r.st),
    strength: strOk.filter((r) => r.d === str.latest).map((r) => ({ id: r.c, ...place(r.c), t: tierName.get(r.t), v: r.v })),
    closing: [...lastOfMonth].sort().map(([ym, d]) => ({ ym, v: strOk.reduce((x, r) => x + (r.d === d ? r.v : 0), 0) })),
    sosMonth: count(sosOk, (r) => r.ym).map((r) => ({ ym: r.name, period: periodOf(r.name), v: r.value })),
    sosCampus: [...byId(sosOk.filter(inYear))].map(([id, v]) => ({ id, v })),
    sus: [{ v: unpackRows<Mov>(data.sus as Packed).filter((r) => ok(r.id) && inYear(r)).reduce((x, r) => x + r.v, 0) }],
    transfers: unpackRows<Tr>(data.tr as Packed).filter((r) => inYear(r) && (!anyPlace || (live.has(r.id) && ok(r.id)))),
    // targets count only for campuses that have students now
    targets: unpackRows<Mov>(data.targets as Packed).filter((r) => inYear(r) && live.has(r.id) && ok(r.id)),
    capacity: str.cap,
  };

  const prevPeriod = options.period[options.period.indexOf(period) + 1];
  // academic months Jun..May of the selected period vs the one before
  const startY = Number(period.slice(0, 4));
  const acad = Array.from({ length: 12 }, (_, i) => {
    const m = ((5 + i) % 12) + 1;
    const y = m >= 6 ? startY : startY + 1;
    return `${y}-${String(m).padStart(2, "0")}`;
  });
  const byYm = (rows: Record<string, unknown>[]) => new Map(rows.map((r) => [s(r.ym), n(r.v)]));
  const admYm = byYm(raw.month);
  const sosYm = byYm(raw.sosMonth);
  const shift = (ym: string) => `${Number(ym.slice(0, 4)) - 1}${ym.slice(4)}`;
  const trend = acad.map((ym) => ({
    month: MONTHS[Number(ym.slice(5, 7)) - 1],
    admissions: admYm.get(ym) ?? 0,
    previous: admYm.get(shift(ym)) ?? 0,
    sos: sosYm.get(ym) ?? 0,
  }));

  const perPeriod = (rows: Record<string, unknown>[]) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(s(r.period), (m.get(s(r.period)) ?? 0) + n(r.v));
    return m;
  };
  const admPer = perPeriod(raw.month);
  const sosPer = perPeriod(raw.sosMonth);
  const yearly = [...admPer.keys()].sort().map((p) => ({ name: p.replace(/^20(\d\d)-20(\d\d)$/, "$1-$2"), value: admPer.get(p) ?? 0 }));

  const admissions = admPer.get(period) ?? 0;
  const admissionsPrev = prevPeriod ? admPer.get(prevPeriod) ?? 0 : 0;
  const sosCount = sosPer.get(period) ?? 0;
  const target = sum(raw.targets);
  const strengthNow = sum(raw.strength);
  const capacityMap = new Map(raw.capacity.map((r) => [n(r.id), n(r.v)]));

  // campus table: admissions, target, SOS, transfers, strength, capacity
  type C = { id: number; campus: string; brand: string; region: string; admissions: number; target: number; sos: number; tin: number; tout: number; strength: number; capacity: number };
  const camp = new Map<number, C>();
  const get = (id: number, c = "", b = "", r = "") => {
    let x = camp.get(id);
    if (!x) { x = { id, campus: c, brand: b, region: r, admissions: 0, target: 0, sos: 0, tin: 0, tout: 0, strength: 0, capacity: capacityMap.get(id) ?? 0 }; camp.set(id, x); }
    if (!x.campus && c) { x.campus = c; x.brand = b; x.region = r; }
    return x;
  };
  for (const r of raw.strength) get(n(r.id), s(r.c), s(r.b), s(r.r)).strength += n(r.v);
  for (const r of raw.byCampus) get(n(r.id), s(r.c), s(r.b), s(r.r)).admissions += n(r.v);
  for (const r of raw.targets) get(n(r.id)).target += n(r.v);
  for (const r of raw.sosCampus) get(n(r.id)).sos += n(r.v);
  for (const r of raw.transfers) { const x = get(n(r.id)); if (r.io === "IN") x.tin += n(r.v); else x.tout += n(r.v); }
  const campuses = [...camp.values()].filter((c) => c.campus).sort((a, b) => b.admissions - a.admissions);

  const tierNow = new Map<string, number>();
  for (const r of raw.strength) tierNow.set(s(r.t), (tierNow.get(s(r.t)) ?? 0) + n(r.v));
  const brandNow = new Map<string, number>();
  for (const r of raw.strength) brandNow.set(s(r.b), (brandNow.get(s(r.b)) ?? 0) + n(r.v));

  // target % only counts campuses that HAVE a target (fair comparison)
  const admAtTarget = campuses.reduce((a, c) => a + (c.target > 0 ? c.admissions : 0), 0);
  const tin = sum(raw.transfers.filter((r) => r.io === "IN"));
  const tout = sum(raw.transfers.filter((r) => r.io === "OUT"));
  const capTotal = campuses.reduce((a, c) => a + (c.capacity && c.strength ? c.capacity : 0), 0);
  const strWithCap = campuses.reduce((a, c) => a + (c.capacity && c.strength ? c.strength : 0), 0);
  // "seats filled" covers only campuses that have a capacity record; show how many are left out
  const campusesWithStudents = campuses.filter((c) => c.strength > 0);
  const capCampuses = campusesWithStudents.filter((c) => c.capacity > 0).length;
  const noCapCampuses = campusesWithStudents.length - capCampuses;

  return {
    meta: { dataTill: options.dataTill, period, prevPeriod },
    options,
    totals: {
      admissions, admissionsPrev, target, admAtTarget, sos: sosCount, suspended: n(raw.sus[0]?.v),
      strengthNow, tin, tout, net: admissions + tin - sosCount - tout,
      utilisation: capTotal ? (strWithCap / capTotal) * 100 : 0,
      capCampuses, noCapCampuses,
      leftAlready: n(raw.status.find((r) => r.name === "SOS")?.value),
    },
    trend,
    yearly,
    closing: raw.closing.map((r) => ({ month: label(s(r.ym)), strength: n(r.v) })).slice(-12),
    tier: raw.tier.map((r) => ({ name: s(r.name), value: n(r.value) })),
    source: raw.source.map((r) => ({ name: s(r.name, "Not Available"), value: n(r.value) })),
    status: raw.status.map((r) => ({ name: s(r.name), value: n(r.value) })),
    strengthTier: [...tierNow].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    strengthBrand: [...brandNow].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    campuses,
  };
}

export type AdmissionsView = NonNullable<Awaited<ReturnType<typeof getAdmissionsView>>>;
