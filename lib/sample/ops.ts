/* Sample data for: Student Presence, BI usage, Open Invoices, Daily Registration, Service Hub. */
import { CAMPUSES, CLASSES, BRANDS, CAMPUS_BY_NAME, classShare, type Campus } from "./world";
import {
  addDays, addMonths, admissionSeason, dataTill, iso, isSchoolDay, jitter, lastDayOfMonth, MONTHS, monthRange, pick, randInt, rng, today, weighted, ymOf,
} from "./core";
import { admissionsActual, campusStrengthOn, monthlyAdmissions, sosOf, transfersOf } from "./strength-admissions";
import { DASHBOARDS } from "@/lib/hub";

type Row = Record<string, unknown>;
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);
const round1 = (x: number) => Math.round(x * 10) / 10;

/* ====================================================================== student presence */
const BUCKETS = ["3 days", "5 days", "7 days", "10 days", "15 days", "20 days", "30 days", "More Than 30 days"];
const BUCKET_P = [0.36, 0.2, 0.14, 0.1, 0.08, 0.05, 0.04, 0.03];

function lastSchoolDay(): Date {
  const t = today();
  let d = addDays(t, t.getUTCDay() === 1 ? -3 : -1);
  while (d.getUTCDay() === 0) d = addDays(d, -1);
  return d;
}

type Cell = { c: Campus; cls: string; n: number; rate: number; inactive: number[] };
let _cells: Cell[] | null = null;
function presenceCells(): Cell[] {
  if (_cells) return _cells;
  const out: Cell[] = [];
  for (const c of CAMPUSES) {
    const cr = rng(`pres-c-${c.id}`);
    const campusRate = 0.87 + cr() * 0.08;
    const total = campusStrengthOn(c, dataTill());
    for (const k of CLASSES) {
      const r = rng(`pres-${c.id}-${k.id}`);
      const n = Math.max(1, Math.round(total * classShare(k.w)));
      const inactiveN = Math.round(n * (0.008 + r() * 0.025));
      const inactive = BUCKET_P.map((p) => Math.round(inactiveN * p * jitter(r, 0.3)));
      out.push({ c, cls: k.name, n, rate: Math.min(0.985, campusRate + (r() - 0.5) * 0.03), inactive });
    }
  }
  return (_cells = out);
}
const cellOk = (x: Cell, branch: string | null, cls: string | null) => (!branch || x.c.name === branch) && (!cls || x.cls === cls);

export function samplePresenceOptions() {
  const cells = presenceCells();
  return {
    o: cells.map((x) => ({ b: x.c.name, c: x.cls })),
    last: [{ d: iso(lastSchoolDay()) }],
    str: [{ c: sum(cells, (x) => x.n) }],
  };
}

export function samplePresenceView(branch: string | null, cls: string | null) {
  const cells = presenceCells().filter((x) => cellOk(x, branch, cls));
  const yd = lastSchoolDay();
  const rateOn = (x: Cell, d: Date) => {
    const r = rng(`pres-d-${x.c.id}-${iso(d)}`);
    const dow = d.getUTCDay() === 6 ? -0.04 : d.getUTCDay() === 1 ? -0.015 : 0;
    return Math.min(0.99, Math.max(0.6, x.rate + dow + (r() - 0.5) * 0.04));
  };
  const present = sum(cells, (x) => Math.round(x.n * rateOn(x, yd)));
  const students = sum(cells, (x) => x.n);
  const byBranch = new Map<string, { n: number; p: number }>();
  for (const x of cells) {
    const v = byBranch.get(x.c.name) ?? { n: 0, p: 0 };
    v.n += x.n; v.p += Math.round(x.n * rateOn(x, yd));
    byBranch.set(x.c.name, v);
  }
  const trend: Row[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = addDays(today(), -i - 1);
    if (d.getUTCDay() === 0) continue;
    const n = sum(cells, (x) => x.n);
    if (n < 100) continue;
    trend.push({ d: iso(d), rate: round1((sum(cells, (x) => x.n * rateOn(x, d)) / n) * 100) });
  }
  const bucketTotals = BUCKETS.map((name, i) => ({ name, value: sum(cells, (x) => x.inactive[i]) }));
  const bBranch = new Map<string, { value: number; long_: number }>();
  const bClass = new Map<string, number>();
  for (const x of cells) {
    const v = bBranch.get(x.c.name) ?? { value: 0, long_: 0 };
    v.value += sum(x.inactive, (a) => a);
    v.long_ += sum(x.inactive.slice(4), (a) => a);
    bBranch.set(x.c.name, v);
    bClass.set(x.cls, (bClass.get(x.cls) ?? 0) + sum(x.inactive, (a) => a));
  }
  const inactiveTotal = sum(bucketTotals, (b) => b.value);
  return {
    yday: [{ d: iso(yd), students, present, absent: Math.round((students - present) * 0.92) }],
    ydayBranch: [...byBranch].map(([name, v]) => ({ name, rate: round1((v.p / v.n) * 100), absent: Math.round((v.n - v.p) * 0.92), total: v.n }))
      .filter((r) => r.total >= 20).sort((a, b) => a.rate - b.rate),
    trend,
    buckets: bucketTotals,
    streakBranch: [...bBranch].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.value - a.value).slice(0, 10),
    streakClass: [...bClass].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10),
    weekAgo: [{ inactive: Math.round(inactiveTotal * 0.92) }],
  };
}

/* ====================================================================== BI usage */
const ROLES = [["Viewer", 78], ["Editor", 16], ["Owner", 6]] as [string, number][];
let _usage: { name: string; grants: number; pop: number }[] | null = null;
const usageDash = () =>
  (_usage ??= DASHBOARDS.map((d) => {
    const r = rng(`usage-${d.name}`);
    return { name: d.name, grants: randInt(r, 14, 95), pop: 0.25 + r() * 0.65 };
  }));
const TOTAL_USERS = 168;

export function sampleUsageOptions() {
  return { d: usageDash().map((x) => ({ d: x.name })).sort((a, b) => a.d.localeCompare(b.d)), up: [{ d: iso(dataTill()) }] };
}

export function sampleUsageView(dashboard: string | null, days: number) {
  const all = usageDash();
  const ds = dashboard ? all.filter((x) => x.name === dashboard) : all;
  const grants = sum(ds, (x) => x.grants);
  const users = dashboard && ds[0] ? ds[0].grants : Math.min(TOTAL_USERS, Math.round(grants * 0.34));
  const activeRate = (x: { pop: number }) => Math.min(0.95, x.pop * (0.55 + Math.min(days, 90) / 220));
  const viewsOf = (x: { grants: number; pop: number }, d: number) => Math.round(x.grants * x.pop * (d / 7) * 2.4);
  const views = sum(ds, (x) => viewsOf(x, days));
  const viewers = Math.min(users, Math.round(sum(ds, (x) => x.grants * activeRate(x)) / Math.max(1, ds.length) * (dashboard ? 1 : 2.1)));
  const downloads = Math.round(views * 0.035);
  const edits = Math.round(views * 0.012);
  const weeks = Math.max(1, Math.ceil(days / 7));
  const mondayThisWeek = addDays(today(), -((today().getUTCDay() + 6) % 7));
  const weekly: Row[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const r = rng(`usage-wk-${w}-${dashboard ?? "all"}`);
    const f = (0.85 + r() * 0.3) * (1 + (weeks - w) * 0.01);
    weekly.push({ wk: iso(addDays(mondayThisWeek, -7 * w)), views: Math.round(views / weeks * f), viewers: Math.max(1, Math.round(viewers * (0.55 + r() * 0.25))) });
  }
  const prevViews = Math.round(views * 0.88);
  return {
    acc: [{ dashboards: ds.length, users, grants, domains: 3 }],
    roles: ROLES.map(([name, w]) => ({ name, value: Math.max(1, Math.round((users * w) / 100)) })),
    perDash: ds.map((x) => ({ name: x.name, users: x.grants, active: Math.round(x.grants * activeRate(x)) })).sort((a, b) => b.users - a.users),
    ev: [{ views, viewers, downloads, edits, accessChanges: Math.max(1, Math.round(edits * 0.25)) }],
    weekly,
    topDash: ds.map((x) => ({ name: x.name, value: viewsOf(x, days) })).sort((a, b) => b.value - a.value).slice(0, 10),
    events: [{ name: "Download Report", value: downloads }, { name: "Edit", value: edits }, { name: "Change User Access", value: Math.max(1, Math.round(edits * 0.25)) }],
    never: [{ never: Math.max(0, Math.round(users - viewers * 1.15)) }],
    prev: [{ views: prevViews, viewers: Math.round(viewers * 0.92), downloads: Math.round(downloads * 0.9), edits: Math.round(edits * 1.1), active: Math.round(viewers * 0.9), is_full: days <= 90 ? 1 : 0 }],
  };
}

/* ====================================================================== open invoices */
export const INVOICE_STATUS = ["Open", "Paid In Full", "Voided", "Pending Approval", "Rejected"] as const;
const FEE: Record<string, number> = { "Horizon Academy": 17500, "Evergreen Schools": 10800, "Crescent Junior": 7600 };
const CONCESSIONS: [string, number][] = [
  ["Sibling Discount", 28], ["Staff Child Concession", 24], ["Merit Scholarship", 15], ["Early Payment Discount", 11],
  ["Need-Based Aid", 9], ["Principal Discretion", 6], ["Transport Concession", 4], ["Admission Promo", 3],
];
type InvCell = { brand: string; campus: string; cls: string; ym: string; status: string; inv: number; amount: number; late: number; fine: number; conc: number };
let _inv: InvCell[] | null = null;
function invoiceCells(): InvCell[] {
  if (_inv) return _inv;
  const out: InvCell[] = [];
  const cur = ymOf(dataTill());
  for (const ym of monthRange(addMonths(cur, -11), cur)) {
    const age = monthRange(ym, cur).length - 1; // months ago
    for (const c of CAMPUSES) {
      const students = campusStrengthOn(c, lastDayOfMonth(ym) > dataTill() ? dataTill() : lastDayOfMonth(ym));
      for (const k of CLASSES) {
        const r = rng(`inv-${c.id}-${k.id}-${ym}`);
        const n = Math.max(1, Math.round(students * classShare(k.w)));
        const fee = FEE[c.brand] * (0.85 + k.id * 0.03);
        const openShare = age === 0 ? 0.38 + r() * 0.1 : age === 1 ? 0.12 + r() * 0.06 : 0.03 + r() * 0.04 + (c.id % 5 === 0 ? 0.03 : 0);
        const shares: [string, number][] = [["Open", openShare], ["Voided", 0.012], ["Pending Approval", age === 0 ? 0.02 : 0.004], ["Rejected", 0.003]];
        const rest = 1 - sum(shares, ([, v]) => v);
        shares.push(["Paid In Full", rest]);
        for (const [status, p] of shares) {
          const inv = Math.round(n * p);
          if (inv <= 0) continue;
          const amount = Math.round(inv * fee * (0.92 + r() * 0.08));
          out.push({
            brand: c.brand, campus: c.name, cls: k.name, ym, status, inv, amount,
            late: status === "Open" ? Math.round(inv * 300 * r()) : 0,
            fine: status === "Open" ? Math.round(inv * 120 * r()) : Math.round(inv * 20 * r()),
            conc: Math.round(inv * fee * (0.06 + r() * 0.06)),
          });
        }
      }
    }
  }
  return (_inv = out);
}

export function sampleInvoiceOptions() {
  const cells = invoiceCells();
  const pairs = new Map<string, { b: string; c: string }>();
  for (const x of cells) pairs.set(x.campus, { b: x.brand, c: x.campus });
  const months = [...new Set(cells.map((x) => x.ym))].sort().reverse();
  return { o: [...pairs.values()], m: months.map((ym) => ({ ym })), up: [{ d: iso(dataTill()) }] };
}

export function sampleInvoiceView(p: { brand: string | null; campus: string | null; month: string | null; status: string | null }) {
  const cells = invoiceCells().filter((x) =>
    (!p.brand || x.brand === p.brand) && (!p.campus || x.campus === p.campus) && (!p.month || x.ym === p.month) && (!p.status || x.status === p.status));
  const by = (st: string) => cells.filter((x) => x.status === st);
  const openCells = by("Open");
  const grp = <T,>(rows: T[], key: (r: T) => string) => { const m = new Map<string, T[]>(); for (const r of rows) { const k = key(r); (m.get(k) ?? m.set(k, []).get(k)!).push(r); } return m; };
  const tot = {
    invoices: sum(cells, (x) => x.inv),
    open: sum(openCells, (x) => x.inv),
    openAmt: sum(openCells, (x) => x.amount),
    overdue: Math.round(sum(openCells.filter((x) => x.ym === ymOf(dataTill())), (x) => x.amount) * 1.9 + sum(openCells.filter((x) => x.ym !== ymOf(dataTill())), (x) => x.amount) * 0.4),
    paid: sum(by("Paid In Full"), (x) => x.inv),
    paidAmt: sum(by("Paid In Full"), (x) => x.amount),
    voided: sum(by("Voided"), (x) => x.inv),
    lateFee: sum(cells, (x) => x.late),
    fine: sum(cells, (x) => x.fine),
    concession: sum(cells, (x) => x.conc),
  };
  const st = [...grp(cells, (x) => x.status)].map(([name, v]) => ({ name, value: sum(v, (x) => x.inv) })).sort((a, b) => b.value - a.value);
  const monthly = [...grp(cells, (x) => x.ym)].sort((a, b) => a[0].localeCompare(b[0])).map(([ym, v]) => ({
    ym, paid: sum(v.filter((x) => x.status === "Paid In Full"), (x) => x.amount), open: sum(v.filter((x) => x.status === "Open"), (x) => x.amount),
  }));
  const camp = [...grp(cells, (x) => x.campus)].map(([name, v]) => {
    const paid = sum(v.filter((x) => x.status === "Paid In Full"), (x) => x.amount);
    const open = sum(v.filter((x) => x.status === "Open"), (x) => x.amount);
    return { name, open: sum(v.filter((x) => x.status === "Open"), (x) => x.inv), openAmt: open, rate: open + paid ? round1((paid / (paid + open)) * 100) : 0 };
  }).sort((a, b) => b.openAmt - a.openAmt);
  const cls = [...grp(cells, (x) => x.cls)].map(([name, v]) => ({ name, value: sum(v.filter((x) => x.status === "Open"), (x) => x.inv) })).sort((a, b) => b.value - a.value).slice(0, 10);
  const concTotal = sum(cells, (x) => x.conc);
  const conc = CONCESSIONS.map(([name, w]) => ({ name, value: Math.round((concTotal * w) / 100) })).slice(0, 8);
  const brandRows = [...grp(cells, (x) => x.brand)].map(([name, v]) => ({ name, value: sum(v.filter((x) => x.status === "Open"), (x) => x.amount) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
  return { tot: [tot], st, monthly, camp, cls, conc, brandRows };
}

/* ====================================================================== daily registration */
const FUNNEL_RATES = { calls: 1, appts: 0.22, walkins: 0.14, tours: 0.09, assess: 0.05, bills: 0.034, paid: 0.024 };
type RegDay = { d: string; ym: string; c: Campus; calls: number; appts: number; walkins: number; tours: number; assess: number; bills: number; paid: number };
let _reg: RegDay[] | null = null;
function regDays(): RegDay[] {
  if (_reg) return _reg;
  const out: RegDay[] = [];
  const t = dataTill();
  const from = new Date(`${addMonths(ymOf(t), -14)}-01T00:00:00Z`);
  for (let d = from; d <= t; d = addDays(d, 1)) {
    if (!isSchoolDay(d)) continue;
    const m = d.getUTCMonth() + 1;
    for (const c of CAMPUSES) {
      const r = rng(`reg-${c.id}-${iso(d)}`);
      const base = (c.base / 18) * admissionSeason(m) * jitter(r, 0.35);
      const calls = Math.max(0, Math.round(base));
      const f = (x: number) => Math.round(calls * x * jitter(r, 0.3));
      out.push({ d: iso(d), ym: iso(d).slice(0, 7), c, calls, appts: f(FUNNEL_RATES.appts), walkins: f(FUNNEL_RATES.walkins), tours: f(FUNNEL_RATES.tours), assess: f(FUNNEL_RATES.assess), bills: f(FUNNEL_RATES.bills), paid: f(FUNNEL_RATES.paid) });
    }
  }
  return (_reg = out);
}

export function sampleRegOptions() {
  const t = iso(dataTill());
  const months = [...new Set(regDays().map((x) => x.ym))].sort().reverse();
  return { o: CAMPUSES.map((c) => ({ r: c.region, c: c.name })), m: months.map((ym) => ({ ym, last: t })) };
}

export function sampleRegView(month: string, region: string | null, campus: string | null) {
  const ok = (c: Campus) => (!region || c.region === region) && (!campus || c.name === campus);
  const days = regDays().filter((x) => ok(x.c));
  const inMonth = days.filter((x) => x.ym === month);
  const items = [
    ["Total Calls Made", sum(inMonth, (x) => x.calls)], ["No. of Appointment Booked", sum(inMonth, (x) => x.appts)], ["No. of Walkins", sum(inMonth, (x) => x.walkins)],
    ["No. of Campus Tour", sum(inMonth, (x) => x.tours)], ["No. of Assessment Taken", sum(inMonth, (x) => x.assess)], ["No. of Bill Generated", sum(inMonth, (x) => x.bills)],
    ["No. of Paid Admissions", sum(inMonth, (x) => x.paid)],
  ].map(([k, v]) => ({ k, v }));
  const byDay = new Map<string, { walkins: number; paid: number }>();
  for (const x of inMonth) { const v = byDay.get(x.d) ?? { walkins: 0, paid: 0 }; v.walkins += x.walkins; v.paid += x.paid; byDay.set(x.d, v); }
  const byCamp = new Map<string, { walkins: number; paid: number; calls: number; tours: number }>();
  for (const x of inMonth) { const v = byCamp.get(x.c.name) ?? { walkins: 0, paid: 0, calls: 0, tours: 0 }; v.walkins += x.walkins; v.paid += x.paid; v.calls += x.calls; v.tours += x.tours; byCamp.set(x.c.name, v); }
  const byMonth = new Map<string, { walkins: number; paid: number }>();
  for (const x of days) { const v = byMonth.get(x.ym) ?? { walkins: 0, paid: 0 }; v.walkins += x.walkins; v.paid += x.paid; byMonth.set(x.ym, v); }
  const cur = ymOf(dataTill());
  const latest = CAMPUSES.filter(ok).map((c) => {
    const r = rng(`reg-latest-${c.id}`);
    const target = Math.round(monthlyAdmissions(c, cur) * 1.2) + 3;
    const achieved = Math.min(target + 4, Math.round(target * (0.35 + r() * 0.9)));
    return { name: c.name, last: iso(dataTill()), achieved, remaining: Math.max(0, target - achieved), strength: campusStrengthOn(c, dataTill()) };
  });
  const sysAdmCamp = CAMPUSES.filter(ok).map((c) => ({ name: c.name, v: admissionsActual(c, month) })).filter((x) => x.v > 0);
  const startYm = "2024-12";
  const sysAdmMonth = monthRange(startYm, cur).map((ym) => ({ ym, v: sum(CAMPUSES.filter(ok), (c) => admissionsActual(c, ym)) }));
  const sysSos = [{ v: sum(CAMPUSES.filter(ok), (c) => sosOf(c, month)) }];
  const sysTr = [{ io: "IN", v: sum(CAMPUSES.filter(ok), (c) => transfersOf(c, month).tin) }, { io: "OUT", v: sum(CAMPUSES.filter(ok), (c) => transfersOf(c, month).tout) }];
  return {
    items,
    daily: [...byDay].sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ d, ...v })),
    camp: [...byCamp].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.paid - a.paid),
    latest,
    monthly: [...byMonth].sort((a, b) => a[0].localeCompare(b[0])).map(([ym, v]) => ({ ym, ...v })),
    sysAdmCamp, sysAdmMonth, sysSos, sysTr,
  };
}

/* ====================================================================== service hub */
const TICKET_DEPTS: Record<string, string[]> = {
  "IT Support": ["Laptop / Desktop Issue", "Network Down", "Software Access", "Printer / Scanner", "Email & Accounts"],
  "Facilities & Maintenance": ["Electrical Repair", "Plumbing", "Furniture", "Cleaning", "Air Conditioning"],
  "HR Services": ["Leave Query", "Payslip Issue", "Contract Letter", "Attendance Correction"],
  "Finance & Accounts": ["Fee Reconciliation", "Reimbursement", "Invoice Query"],
  "Admissions Desk": ["Form Correction", "Transfer Certificate", "Fee Voucher Reissue"],
  Academics: ["Timetable Change", "Exam Material", "Result Query"],
  Transport: ["Route Change", "Vehicle Breakdown"],
  Procurement: ["Stationery Request", "Lab Equipment"],
};
const DEPT_W2: [string, number][] = [["IT Support", 28], ["Facilities & Maintenance", 22], ["HR Services", 14], ["Finance & Accounts", 11], ["Admissions Desk", 9], ["Academics", 7], ["Transport", 5], ["Procurement", 4]];
const STATUS_NAMES: [string, number][] = [["Completed", 50], ["Closed", 17], ["Assigned-Inprocess", 13], ["Re-Assigned-Inprocess", 3], ["On Hold", 5], ["New", 7], ["Pending Approval", 5]];
const stateOf = (s: string) => (s === "Completed" || s === "Closed" ? "Resolved" : s === "Assigned-Inprocess" || s === "Re-Assigned-Inprocess" ? "In progress" : s === "On Hold" ? "On hold" : "Open");

type Ticket = { id: number; campus: Campus; dept: string; cat: string; status: string; state: string; created: string; age: number; tat: number; red: boolean };
let _tickets: Ticket[] | null = null;
function tickets(): Ticket[] {
  if (_tickets) return _tickets;
  const out: Ticket[] = [];
  const t = dataTill();
  const from = addDays(t, -420);
  let id = 80001;
  for (let d = from; d <= t; d = addDays(d, 1)) {
    if (d.getUTCDay() === 0) continue;
    const r = rng(`tk-${iso(d)}`);
    const n = Math.round(24 * jitter(r, 0.4));
    for (let i = 0; i < n; i++) {
      const dept = weighted(r, DEPT_W2);
      const age = Math.round((t.getTime() - d.getTime()) / 86400000);
      // old tickets are mostly resolved
      let status = weighted(r, STATUS_NAMES);
      if (age > 45 && stateOf(status) !== "Resolved" && r() < 0.9) status = r() < 0.8 ? "Completed" : "Closed";
      const state = stateOf(status);
      out.push({
        id: id++, campus: pick(r, CAMPUSES), dept, cat: pick(r, TICKET_DEPTS[dept]), status, state,
        created: iso(d), age, tat: round1(1 + r() * r() * 14), red: state !== "Resolved" && r() < 0.07,
      });
    }
  }
  return (_tickets = out);
}

export function sampleTicketOptions() {
  const t = iso(dataTill());
  const o = CAMPUSES.flatMap((c) => Object.keys(TICKET_DEPTS).map((d) => ({ r: c.region, d, c: c.name }))) as Row[];
  return { o, up: [{ d: t, u: t, lag: 1 }] };
}

export function sampleTicketView(p: { region: string | null; department: string | null; campus: string | null; state: string | null; pfrom: string | null; pto: string | null }) {
  const base = tickets().filter((x) => (!p.region || x.campus.region === p.region) && (!p.department || x.dept === p.department) && (!p.campus || x.campus.name === p.campus) && (!p.state || x.state === p.state));
  const rows = base.filter((x) => (!p.pfrom || x.created >= p.pfrom) && (!p.pto || x.created < p.pto));
  const resolved = rows.filter((x) => x.state === "Resolved");
  const avgTat = (xs: Ticket[]) => { const r = xs.filter((x) => x.state === "Resolved"); return r.length ? round1(sum(r, (x) => x.tat) / r.length) : null; };
  const grp = (xs: Ticket[], key: (x: Ticket) => string) => { const m = new Map<string, Ticket[]>(); for (const x of xs) (m.get(key(x)) ?? m.set(key(x), []).get(key(x))!).push(x); return m; };
  const notRes = (xs: Ticket[]) => xs.filter((x) => x.state !== "Resolved");
  const tot = {
    total: rows.length, resolved: resolved.length, open: rows.filter((x) => x.state === "Open").length, inprog: rows.filter((x) => x.state === "In progress").length,
    hold: rows.filter((x) => x.state === "On hold").length, stale: notRes(rows).filter((x) => x.age > 30).length, redflag: notRes(rows).filter((x) => x.red).length, tat: avgTat(rows),
  };
  const aging = (x: Ticket) => (x.age <= 7 ? "0-7 days" : x.age <= 30 ? "8-30 days" : x.age <= 90 ? "31-90 days" : "90+ days");
  return {
    tot: [tot],
    month: [...grp(base, (x) => x.created.slice(0, 7))].sort((a, b) => a[0].localeCompare(b[0])).map(([ym, v]) => ({ ym, created: v.length, resolved: v.filter((x) => x.state === "Resolved").length })),
    dept: [...grp(rows, (x) => x.dept)].map(([name, v]) => ({ name, total: v.length, open: notRes(v).length, tat: avgTat(v) })).sort((a, b) => b.total - a.total),
    cat: [...grp(rows, (x) => x.cat)].map(([name, v]) => ({ name, total: v.length, open: notRes(v).length })).sort((a, b) => b.total - a.total).slice(0, 10),
    camp: [...grp(rows, (x) => x.campus.name)].map(([name, v]) => ({ name, total: v.length, open: notRes(v).length })).sort((a, b) => b.open - a.open || b.total - a.total).slice(0, 10),
    st: [...grp(rows, (x) => x.state)].map(([name, v]) => ({ name, value: v.length })).sort((a, b) => b.value - a.value),
    aging: [...grp(notRes(rows), aging)].map(([name, v]) => ({ name, value: v.length })),
    oldest: notRes(rows).sort((a, b) => b.age - a.age).slice(0, 60).map((x) => ({ id: x.id, campus: x.campus.name, dept: x.dept, cat: x.cat, status: x.status, created: x.created, age: x.age })),
  };
}
