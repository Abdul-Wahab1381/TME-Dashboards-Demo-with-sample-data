/* Sample staff roster + the HR dashboards built on it (attendance, certification, qualification). */
import { CAMPUSES, type Campus } from "./world";
import {
  addDays, addMonths, dataTill, iso, isSchoolDay, jitter, lastDayOfMonth, monthRange, pick, randInt, rng, today, weighted, ymOf,
} from "./core";

type Row = Record<string, unknown>;

export const DEPARTMENTS = ["Teaching", "Administration", "Support Staff", "Management", "IT & Systems", "Accounts & Finance"] as const;
export const DEPT_W: [string, number][] = [["Teaching", 66], ["Administration", 9], ["Support Staff", 14], ["Management", 4], ["IT & Systems", 3], ["Accounts & Finance", 4]];
export const EMP_TYPES: [string, number][] = [["Permanent", 78], ["Contract", 15], ["Probation", 7]];
const FIRST = ["Ayesha", "Bilal", "Hira", "Usman", "Maryam", "Hamza", "Sana", "Ali", "Noor", "Zainab", "Imran", "Fatima", "Kamran", "Saba", "Talha", "Iqra", "Rizwan", "Mehwish", "Adeel", "Hina"];
const LAST = ["Khan", "Ahmed", "Malik", "Sheikh", "Butt", "Raza", "Qureshi", "Hussain", "Iqbal", "Siddiqui", "Chaudhry", "Mirza"];

export type Staff = {
  id: number;
  name: string;
  campus: Campus;
  dept: string;
  empType: string;
  /** Permanent / Part Time / Visiting (derived from designation in the real data). */
  ty: string;
  designation: string;
  gender: 1 | 2;
  status: "On Job" | "Resigned" | "Terminated" | "Probation";
  joined: Date;
  left: Date | null;
  inHr: boolean;
};

const DESIGNATIONS: Record<string, string[]> = {
  Teaching: ["Teacher", "Senior Teacher", "Head of Department", "Subject Specialist", "Coordinator"],
  Administration: ["Office Assistant", "Admissions Officer", "Receptionist", "Administrator"],
  "Support Staff": ["Peon", "Security Guard", "Driver", "Maintenance Staff"],
  Management: ["Principal", "Vice Principal", "Campus Manager"],
  "IT & Systems": ["IT Officer", "Systems Support"],
  "Accounts & Finance": ["Accountant", "Fee Officer"],
};

let _staff: Staff[] | null = null;
export function roster(): Staff[] {
  if (_staff) return _staff;
  const out: Staff[] = [];
  const t = today();
  let id = 5001;
  for (const c of CAMPUSES) {
    const r = rng(`staff-${c.id}`);
    const active = Math.round(c.base / 15) + randInt(r, 0, 6);
    const leavers = Math.round(active * (0.12 + r() * 0.1));
    for (let i = 0; i < active + leavers; i++) {
      const dept = weighted(r, DEPT_W);
      const left = i >= active;
      const joined = addDays(t, -randInt(r, left ? 200 : 20, 365 * 9));
      const ty = dept === "Teaching" ? weighted(r, [["Permanent", 82], ["Part Time", 12], ["Visiting", 6]] as [string, number][]) : "Permanent";
      const designation = pick(r, DESIGNATIONS[dept]);
      out.push({
        id: id++,
        name: `${pick(r, FIRST)} ${pick(r, LAST)}`,
        campus: c,
        dept,
        empType: weighted(r, EMP_TYPES),
        ty,
        designation: ty === "Permanent" ? designation : `${ty} ${designation}`,
        gender: r() < 0.38 ? 1 : 2,
        status: left ? (r() < 0.8 ? "Resigned" : "Terminated") : "On Job",
        joined,
        left: left ? addDays(t, -randInt(r, 5, Math.min(360, Math.max(6, Math.round((t.getTime() - joined.getTime()) / 86400000) - 1)))) : null,
        inHr: r() > 0.03,
      });
    }
  }
  return (_staff = out);
}

const onJob = (e: Staff, d: Date) => e.joined <= d && (!e.left || e.left > d);

/* ---------------------------------------------------------------- attendance */
let _att: { emp: Row[]; day: Row[]; months: string[] } | null = null;
function attendance() {
  if (_att) return _att;
  const t = dataTill();
  const months = monthRange(addMonths(ymOf(t), -11), ymOf(t));
  const emp: Row[] = [];
  const dayAgg = new Map<string, { d: string; r: string; b: string; c: string; ty: string; hr: number; n: number; p: number; ab: number }>();
  for (const ym of months) {
    const first = new Date(`${ym}-01T00:00:00Z`);
    const last = lastDayOfMonth(ym) > t ? t : lastDayOfMonth(ym);
    const days: Date[] = [];
    for (let d = first; d <= last; d = addDays(d, 1)) if (isSchoolDay(d)) days.push(d);
    if (!days.length) continue;
    for (const e of roster()) {
      if (!onJob(e, last) && !onJob(e, first)) continue;
      const r = rng(`att-${e.id}-${ym}`);
      const away = r() < 0.012; // on long leave: never present this month
      const pAbsent = 0.02 + r() * 0.05;
      let n = 0, p = 0, ab = 0, lv = 0, un = 0, la = 0, ea = 0;
      for (const d of days) {
        if (!onJob(e, d)) continue;
        const x = r();
        const status = away ? (x < 0.5 ? "On Leave" : "Absent") : x < pAbsent ? "Absent" : x < pAbsent + 0.025 ? "On Leave" : x < pAbsent + 0.032 ? "Unpaid Leave" : "Present";
        n++;
        if (status === "Present") { p++; if (r() < 0.07) la++; if (r() < 0.025) ea++; }
        else if (status === "Absent") ab++;
        else if (status === "On Leave") lv++;
        else un++;
        const key = `${iso(d)}|${e.campus.id}|${e.ty}|${e.inHr ? 1 : 0}`;
        let a = dayAgg.get(key);
        if (!a) { a = { d: iso(d), r: e.campus.region, b: e.campus.brand, c: e.campus.name, ty: e.ty, hr: e.inHr ? 1 : 0, n: 0, p: 0, ab: 0 }; dayAgg.set(key, a); }
        a.n++;
        if (status === "Present") a.p++;
        if (status === "Absent") a.ab++;
      }
      if (n === 0) continue;
      emp.push({ ym, r: e.campus.region, b: e.campus.brand, c: e.campus.name, dep: e.dept, et: e.empType, ty: e.ty, e: e.id, hr: e.inHr ? 1 : 0, n, p, ab, lv, un, la, ea });
    }
  }
  return (_att = { emp, day: [...dayAgg.values()], months });
}

export function sampleAttendanceData() {
  const a = attendance();
  return { emp: a.emp, day: a.day };
}
export function sampleAttendanceOptions() {
  const t = dataTill();
  const a = attendance();
  return {
    o: CAMPUSES.map((c) => ({ r: c.region, b: c.brand, c: c.name })) as Row[],
    m: [...a.months].reverse().map((ym) => ({ ym, last: iso(t) })),
  };
}

/* ------------------------------------------------------------- certification */
export const CERT_CATEGORIES: [string, number][] = [
  ["Teaching / training courses", 24], ["NSE in-house training", 22], ["IT / digital skills", 12], ["Cambridge / Pearson / Oxford", 9],
  ["English / British Council", 8], ["Microsoft", 6], ["Google", 5], ["Safeguarding / first aid", 5],
  ["Appreciation / experience letters", 4], ["Other schools' programmes", 2], ["Other", 2], ["Not given", 1],
];
const BODIES: [string, number][] = [
  ["Northstar Training Academy", 20], ["British Council", 12], ["Cambridge Assessment", 10], ["Microsoft", 8], ["Google for Education", 7],
  ["Punjab Teachers Board", 9], ["Red Crescent", 5], ["Aga Khan University EB", 6], ["Allama Iqbal Open University", 8], ["Local Institute", 5],
];

export function sampleCertRows(snapshot: "now" | "prev"): Row[] {
  const rows: Row[] = [];
  const t = today();
  const cutoff = addDays(t, -30);
  for (const e of roster()) {
    if (snapshot === "prev" && e.joined > cutoff) continue;
    const r = rng(`cert-${e.id}`);
    const k = e.dept === "Teaching" ? randInt(r, 0, 5) : randInt(r, 0, 2);
    if (k === 0 && r() < 0.6) continue; // many staff have no certificate logged
    for (let i = 0; i < Math.max(1, k); i++) {
      const category = weighted(r, CERT_CATEGORIES);
      const bo = category === "Not given" || r() < 0.08 ? null : weighted(r, BODIES);
      const y = r() < 0.05 ? null : t.getUTCFullYear() - weighted(r, [[0, 18], [1, 17], [2, 15], [3, 12], [4, 10], [5, 8], [6, 6], [7, 5], [8, 4], [9, 3], [11, 2]] as [number, number][]);
      rows.push({
        e: e.id, d: e.dept, br: e.campus.name, b: e.campus.brand, p: e.campus.province, st: e.status === "Probation" ? "On Job" : e.status,
        g: e.gender, c: category, bo, y,
      });
    }
  }
  return rows;
}
export function sampleCertMeta() {
  const hrByBrand: Record<string, number> = {};
  for (const e of roster()) if (e.status === "On Job") hrByBrand[e.campus.brand] = (hrByBrand[e.campus.brand] ?? 0) + 1;
  return { d: iso(dataTill()), hrByBrand };
}

/* ------------------------------------------------------------- qualification */
export const EDU: { name: string; rank: number; w: number }[] = [
  { name: "Primary Education", rank: 1, w: 0 }, { name: "Middle Education", rank: 2, w: 1 },
  { name: "Secondary Education", rank: 3, w: 4 }, { name: "Higher Secondary Education", rank: 4, w: 14 },
  { name: "Diploma Education", rank: 5, w: 5 }, { name: "Bachelor Education", rank: 6, w: 46 },
  { name: "Master Education", rank: 7, w: 26 }, { name: "PhD Education", rank: 8, w: 1.2 },
];
const DEGREES: Record<number, string[]> = {
  3: ["Matriculation (Science)", "Matriculation (Arts)"], 4: ["F.Sc Pre-Medical", "F.A", "I.Com", "ICS"],
  5: ["DAE", "Montessori Diploma", "PTC / CT"], 6: ["B.Sc", "B.A", "B.Ed", "BS English", "BS Computer Science", "BBA"],
  7: ["M.A English", "M.Sc Mathematics", "M.Ed", "MBA", "M.Sc Physics", "M.A Urdu", "M.Phil Education"], 8: ["PhD Education", "PhD Management"],
};
const INSTITUTES = ["University of the Punjab", "University of Karachi", "University of Peshawar", "Allama Iqbal Open University (AIOU)", "National University of Modern Languages (NUML)",
  "Lahore College for Women University", "GC University Lahore", "Bahauddin Zakariya University", "Quaid-i-Azam University", "Virtual University of Pakistan", "University of Education Lahore", "Government College Faisalabad"];

export type EduRec = { emp: number; region: string; branch: string; status: string; edu: string; rank: number; degree: string | null; institute: string | null; year: number | null; validYear: boolean };

let _edu: { highest: EduRec[]; clean: EduRec[]; joined: Map<number, Date> } | null = null;
function education() {
  if (_edu) return _edu;
  const highest: EduRec[] = [];
  const clean: EduRec[] = [];
  const joined = new Map<number, Date>();
  const year = today().getUTCFullYear();
  for (const e of roster()) {
    const r = rng(`edu-${e.id}`);
    joined.set(e.id, e.joined);
    const base = weighted(r, EDU.filter((x) => x.w > 0).map((x) => [x, x.w] as [typeof EDU[number], number]));
    const mk = (lvl: typeof EDU[number]): EduRec => {
      const y = year - randInt(r, 1, 28);
      const bad = r() < 0.02;
      return {
        emp: e.id, region: e.campus.region, branch: e.campus.name, status: e.status === "Probation" ? "On Job" : e.status,
        edu: lvl.name, rank: lvl.rank,
        degree: r() < 0.04 || !DEGREES[lvl.rank] ? null : pick(r, DEGREES[lvl.rank]),
        institute: r() < 0.07 ? null : pick(r, INSTITUTES),
        year: bad ? (r() < 0.5 ? null : year + 3) : y, validYear: !bad,
      };
    };
    const top = mk(base);
    highest.push(top);
    clean.push(top);
    // earlier qualifications
    for (const lvl of EDU.filter((x) => x.rank < base.rank && x.rank >= 3 && r() < 0.8)) clean.push(mk(lvl));
  }
  return (_edu = { highest, clean, joined });
}

export type QualParams = { region: string | null; branch: string | null; status: string | null; level: string | null };

function qualFilter(recs: EduRec[], p: QualParams, withLevel: boolean) {
  return recs.filter((x) =>
    (!p.region || x.region === p.region) && (!p.branch || x.branch === p.branch) &&
    (p.status === null ? x.status !== "Resigned" && x.status !== "Terminated" : p.status === "all" ? true : x.status === p.status) &&
    (!withLevel || !p.level || x.edu === p.level));
}
const top = <T,>(m: Map<string, number>, k: number): { name: string; value: number }[] =>
  [...m].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, k);
const count = (xs: string[]) => { const m = new Map<string, number>(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return m; };

export function sampleQualOptions() {
  const { highest } = education();
  return {
    o: highest.map((x) => ({ r: x.region, b: x.branch, st: x.status, e: x.edu })) as Row[],
    up: [{ d: iso(dataTill()) }],
    hr: [{ c: roster().filter((e) => e.status === "On Job").length }],
  };
}

export function sampleQualView(p: QualParams) {
  const { highest, clean } = education();
  const H = qualFilter(highest, p, true);
  const Hall = qualFilter(highest, p, false);
  const C = qualFilter(clean, p, true);
  const tot = { staff: H.length, graduates: H.filter((x) => x.rank >= 6).length, masters: H.filter((x) => x.rank >= 7).length, phd: H.filter((x) => x.rank === 8).length };
  const levels = EDU.map((l) => ({ name: l.name, r: l.rank, value: Hall.filter((x) => x.edu === l.name).length })).filter((l) => l.value > 0);
  const byRegion = new Map<string, { staff: number; masters: number }>();
  const byBranch = new Map<string, { staff: number; masters: number }>();
  for (const x of H) {
    for (const [m, k] of [[byRegion, x.region], [byBranch, x.branch]] as const) {
      const v = m.get(k) ?? { staff: 0, masters: 0 };
      v.staff++; if (x.rank >= 7) v.masters++;
      m.set(k, v);
    }
  }
  const instituteStaff = new Map<string, Set<number>>();
  for (const x of C) if (x.institute && x.rank >= 6) { const s = instituteStaff.get(x.institute) ?? new Set<number>(); s.add(x.emp); instituteStaff.set(x.institute, s); }
  const decade = count(H.filter((x) => x.validYear && x.year).map((x) => `${Math.floor((x.year as number) / 10) * 10}s`));
  return {
    tot,
    levels,
    regions: [...byRegion].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.staff - a.staff),
    branches: [...byBranch].map(([name, v]) => ({ name, ...v })).filter((b) => b.staff >= 10).sort((a, b) => b.masters / b.staff - a.masters / a.staff),
    institutes: [...instituteStaff].map(([name, s]) => ({ name, value: s.size })).sort((a, b) => b.value - a.value).slice(0, 10),
    degrees: top(count(H.filter((x) => x.degree).map((x) => x.degree as string)), 10),
    decade: [...decade].map(([name, value]) => ({ name, value })).sort((a, b) => a.name.localeCompare(b.name)),
    quality: { records: C.length, noDegree: C.filter((x) => !x.degree).length, noInstitute: C.filter((x) => !x.institute).length, badYear: C.filter((x) => !x.validYear || !x.year).length },
  };
}

/** The same KPIs about 30 days ago (staff who joined in the last 30 days are not counted). */
export function sampleQualPrev(p: QualParams) {
  const { highest, clean, joined } = education();
  const cutoff = addDays(today(), -30);
  const old = (x: EduRec) => (joined.get(x.emp) as Date) <= cutoff;
  const H = qualFilter(highest.filter(old), p, true);
  const C = qualFilter(clean.filter(old), p, true);
  return {
    tot: { staff: H.length, graduates: H.filter((x) => x.rank >= 6).length, masters: H.filter((x) => x.rank >= 7).length, phd: H.filter((x) => x.rank === 8).length },
    qd: { records: C.length, noInstitute: C.filter((x) => !x.institute).length },
  };
}
