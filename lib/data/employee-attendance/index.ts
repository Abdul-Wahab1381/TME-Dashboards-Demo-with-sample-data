import "server-only";
import { cached, opt, s } from "@/lib/data-utils";
import { sampleAttendanceData, sampleAttendanceOptions } from "@/lib/sample/hr";
import { startMonth } from "@/lib/forecast";
import { packRows, unpackRows, type Packed } from "@/lib/pack";

/*
  Employee Attendance — live from sample data (HRMS.Employee_Attendance, all uploads; each upload adds new days).
  Looker rule kept: Designation -> Visiting / Part Time / Permanent.
  Only staff "On Job" are counted (resigned staff keep getting "Absent" rows, which would distort the rate).
  Working day = Present, Absent, On Leave, Unpaid Leave (Day Off and Holiday are not counted).
*/

export type AttFilters = { month?: string; region?: string; brand?: string; campus?: string; type?: string; scope?: string };

type EmpRow = { ym: string; r: string; b: string; c: string; dep: string; et: string; ty: string; e: number; hr: number; n: number; p: number; ab: number; lv: number; un: number; la: number; ea: number };
type DayRow = { d: string; r: string; b: string; c: string; ty: string; hr: number; n: number; p: number; ab: number };

const loadData = cached("att-data-1", async () => {
  const { emp, day } = sampleAttendanceData();
  return {
    emp: packRows(emp, ["ym", "r", "b", "c", "dep", "et", "ty"], ["e", "hr", "n", "p", "ab", "lv", "un", "la", "ea"]),
    day: packRows(day, ["d", "r", "b", "c", "ty"], ["hr", "n", "p", "ab"]),
  };
}, { compress: true });

const loadOptions = cached("att-options", async () => {
  const { o, m } = sampleAttendanceOptions();
  const u = (k: string) => [...new Set(o.map((r) => s(r[k])))].filter((x) => x !== "Unknown").sort();
  return { region: u("r"), brand: u("b"), campus: o.map((r) => ({ c: s(r.c), b: s(r.b), r: s(r.r) })).sort((a, b) => a.c.localeCompare(b.c)), month: m.map((r) => s(r.ym)), type: ["Permanent", "Part Time", "Visiting"], dataTill: s(m[0]?.last, "") };
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

const r1 = (p: number, days: number) => (days > 0 ? Math.round((p / days) * 1000) / 10 : 0);

export async function getAttendanceView(f: AttFilters) {
  const options = await loadOptions();
  if (!options) return null;
  // in the first week of a month open on the last complete month, not on 1-7 days of data
  const defaultMonth = startMonth(options.month);
  const month = f.month && options.month.includes(f.month) ? f.month : defaultMonth;
  if (!month) return null;
  const scope = f.scope === 'all' ? 'all' : 'hr';
  const raw = await loadData();
  if (!raw) return null;
  const region = opt(f.region), brand = opt(f.brand), campus = opt(f.campus), type = opt(f.type);
  const ok = (x: { r: string; b: string; c: string; ty: string; hr: number }) =>
    (scope === "all" || x.hr === 1) && (!region || x.r === region) && (!brand || x.b === brand) && (!campus || x.c === campus) && (!type || x.ty === type);
  const empAll = unpackRows<EmpRow>(raw.emp as Packed);
  const work = empAll.filter((x) => x.n > 0 && ok(x));
  const rows = work.filter((x) => x.ym === month);
  const days = unpackRows<DayRow>(raw.day as Packed).filter((x) => x.d.startsWith(month) && ok(x));

  const sumOf = <T,>(rs: T[], k: (r: T) => number) => rs.reduce((a, r) => a + k(r), 0);
  const groupBy = <T,>(rs: T[], k: (r: T) => string) => {
    const g = new Map<string, T[]>();
    for (const r of rs) { const key = k(r); const a = g.get(key); if (a) a.push(r); else g.set(key, [r]); }
    return g;
  };
  const staffOf = (rs: EmpRow[]) => new Set(rs.map((r) => r.e)).size;
  const rateOf = (rs: { p: number; n: number }[]) => r1(sumOf(rs, (r) => r.p), sumOf(rs, (r) => r.n));

  const perEmp = [...groupBy(rows, (r) => String(r.e)).values()];
  const bucket = (a: number) => (a === 0 ? "No absence" : a <= 2 ? "1-2 days" : a <= 5 ? "3-5 days" : "6+ days");
  const repeat = groupBy(perEmp, (rs) => bucket(sumOf(rs, (r) => r.ab)));
  const neverRows = perEmp.filter((rs) => sumOf(rs, (r) => r.p) === 0);
  const neverDept = [...groupBy(neverRows, (rs) => rs[0].dep)].sort((a, b) => b[1].length - a[1].length)[0]?.[0] ?? "";
  // data check: staff the attendance system marks "On Job" but the HR master does not list as active that month
  const notInHr = new Set(empAll.filter((x) => x.ym === month && x.hr === 0).map((x) => x.e)).size;

  const order = ["No absence", "1-2 days", "3-5 days", "6+ days"];
  return {
    meta: { dataTill: options.dataTill, month, defaultMonth, scope, notInHr },
    options,
    totals: {
      staff: staffOf(rows), days: sumOf(rows, (r) => r.n), present: sumOf(rows, (r) => r.p), absent: sumOf(rows, (r) => r.ab), leave: sumOf(rows, (r) => r.lv), unpaid: sumOf(rows, (r) => r.un),
      late: sumOf(rows, (r) => r.la), early: sumOf(rows, (r) => r.ea), never: neverRows.length, neverDept,
    },
    daily: [...groupBy(days, (r) => r.d)].filter(([, rs]) => sumOf(rs, (r) => r.n) >= 50).sort((a, b) => a[0].localeCompare(b[0]))
      .map(([d, rs]) => ({ day: d.slice(8, 10), rate: rateOf(rs), absent: sumOf(rs, (r) => r.ab) })),
    monthly: [...groupBy(work, (r) => r.ym)].sort((a, b) => a[0].localeCompare(b[0])).map(([ym, rs]) => ({ month: MONTHS[Number(ym.slice(5, 7)) - 1], rate: rateOf(rs) })),
    camp: [...groupBy(rows, (r) => r.c)].map(([name, rs]) => ({ name: s(name), rate: rateOf(rs), absent: sumOf(rs, (r) => r.ab), staff: staffOf(rs) })).filter((x) => x.staff >= 5).sort((a, b) => a.rate - b.rate),
    dept: [...groupBy(rows, (r) => r.dep)].map(([name, rs]) => ({ name: s(name), rate: rateOf(rs), staff: staffOf(rs) })).filter((x) => x.staff >= 5).sort((a, b) => a.rate - b.rate),
    etype: [...groupBy(rows, (r) => r.et)].map(([name, rs]) => ({ name: s(name), rate: rateOf(rs), staff: staffOf(rs), late: sumOf(rs, (r) => r.la) })).sort((a, b) => b.staff - a.staff),
    repeat: order.map((name) => ({ name, value: repeat.get(name)?.length ?? 0 })),
  };
}
