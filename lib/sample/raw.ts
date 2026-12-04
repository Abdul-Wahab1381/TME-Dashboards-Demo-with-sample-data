/* Sample "table rows" for the dashboards that read raw rows (the shapes the old BigQuery tables had). */
import { CAMPUSES, CLASSES, SOURCES, classShare, type Campus } from "./world";
import { addDays, addMonths, dataTill, iso, isSchoolDay, jitter, lastDayOfMonth, monthRange, pick, randInt, rng, today, weighted, ymOf } from "./core";
import { campusStrengthOn, monthlyAdmissions, sosOf, transfersOf, sampleStartYm } from "./strength-admissions";
import { roster } from "./hr";

type Row = Record<string, unknown>;
const memo = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
export const TIER_CODES = ["EY", "PY", "MY", "UMY", "CY"] as const;
const TIER_OF_CLASS = (name: string) => (/Playgroup|Nursery|Prep/.test(name) ? "EY" : /Grade [1-5]$/.test(name) ? "PY" : "MY");
const FIRST = ["Ayaan", "Zara", "Hamza", "Inaya", "Daniyal", "Mahnoor", "Rayyan", "Alina", "Shahzaib", "Eman", "Arham", "Minahil", "Taha", "Laiba", "Moiz", "Areeba"];
const LAST = ["Khan", "Ahmed", "Malik", "Sheikh", "Butt", "Raza", "Qureshi", "Hussain", "Iqbal", "Siddiqui", "Chaudhry", "Mirza"];
const cluster = (c: Campus) => `${c.city} Cluster`;

/* ------------------------------------------------------------------ children benefit */
export const childrenRows = memo((): Row[] => {
  const out: Row[] = [];
  const t = today();
  for (const e of roster()) {
    if (e.status !== "On Job") continue;
    const r = rng(`child-${e.id}`);
    if (r() > 0.27) continue;
    const kids = weighted(r, [[1, 62], [2, 30], [3, 8]] as [number, number][]);
    for (let i = 0; i < kids; i++) {
      const tier = weighted(r, [["Not Applicable", 12], ["EY", 22], ["PY", 34], ["MY", 18], ["UMY", 9], ["CY", 5]] as [string, number][]);
      out.push({
        EmpID: e.id, EmployeeName: e.name, Department_Name: e.dept, RegionCode: e.campus.region, Province_Name: e.campus.province,
        City_Name: e.campus.city, Cluster_Name: cluster(e.campus), Branch_Name: e.campus.name, Brand_name: e.campus.brand, TierCode: tier,
        DiscountType: weighted(r, [[100, 45], [50, 40], [25, 15]] as [number, number][]),
        AdmissionStatus: weighted(r, [["Active", 90], ["SOS", 6], ["Suspended", 4]] as [string, number][]),
        AdmissionDate: iso(addDays(t, -randInt(r, 10, 365 * 6))), Uploaded_At: iso(t),
      });
    }
  }
  return out;
});
export const childrenPrevRows = memo((): Row[] => {
  const cut = iso(addDays(today(), -45));
  return childrenRows().filter((r) => String(r.AdmissionDate) <= cut || Number(r.EmpID) % 7 !== 0);
});

/* ------------------------------------------------------------------ footfall + daily register */
export const VISIT_TYPES: [string, number][] = [["Admission Enquiry", 34], ["Campus Tour", 18], ["Parent Meeting", 20], ["Fee Query", 12], ["Vendor / Supplier", 6], ["Other", 10]];
export const footfallRows = memo((): Row[] => {
  const out: Row[] = [];
  const t = dataTill();
  for (let d = addDays(t, -400); d <= t; d = addDays(d, 1)) {
    if (!isSchoolDay(d)) continue;
    const m = d.getUTCMonth() + 1;
    for (const c of CAMPUSES) {
      const r = rng(`ff-${c.id}-${iso(d)}`);
      for (const [vt, w] of VISIT_TYPES) {
        if (r() < 0.3) continue;
        const v = Math.round((c.base / 160) * (w / 15) * (m === 3 || m === 4 || m === 8 ? 1.6 : 1) * jitter(r, 0.4));
        if (v <= 0) continue;
        out.push({ CampusID: c.id, CampusName: c.name, CampusCityName: c.city, ProvinceName: c.province, VisitTypeName: vt, Visitors: v, AddedOn: iso(d) });
      }
    }
  }
  return out;
});

const CHECKLIST: [string, number][] = [
  ["Total Calls Made", 1], ["No. of Appointment Booked", 0.22], ["No. of Walkins", 0.14], ["No. of Campus Tour", 0.09],
  ["No. of Assessment Taken", 0.05], ["No. of Bill Generated", 0.034], ["No. of Paid Admissions", 0.024], ["No. of Closed Admissions", 0.006],
];
export const dailyRegisterRows = memo((): Row[] => {
  const out: Row[] = [];
  const t = dataTill();
  for (let d = addDays(t, -420); d <= t; d = addDays(d, 1)) {
    if (!isSchoolDay(d)) continue;
    const m = d.getUTCMonth() + 1;
    for (const c of CAMPUSES) {
      const r = rng(`dr-${c.id}-${iso(d)}`);
      const calls = Math.max(0, Math.round((c.base / 18) * ([0.55, 0.6, 1.5, 1.7, 1.1, 1.3, 1.6, 1.35, 0.8, 0.6, 0.5, 0.45][m - 1]) * jitter(r, 0.35)));
      for (const [k, f] of CHECKLIST) {
        const v = k === "Total Calls Made" ? calls : Math.round(calls * f * jitter(r, 0.3));
        out.push({ CampusID: c.id, CampusName: c.name, CampusCityName: c.city, ProvinceName: c.province, RegionCode: c.region, ChecklistType: k, Counts: v, AddedOn: iso(d) });
      }
    }
  }
  return out;
});
export const dailyRegisterLatest = memo((): Row[] => {
  const out: Row[] = [];
  const cur = ymOf(dataTill());
  for (const c of CAMPUSES) {
    const r = rng(`reg-target-${c.id}`);
    const target = Math.round(monthlyAdmissions(c, cur) * 3.2) + 8;
    const achieved = Math.min(target + 6, Math.round(target * (0.4 + r() * 0.85)));
    const remaining = Math.max(0, target - achieved);
    for (const [k, v] of [["Target Achieved", achieved], ["Remaining Target", remaining], ["Current Campus Strength", campusStrengthOn(c, dataTill())]] as [string, number][]) {
      out.push({
        CampusID: c.id, CampusName: c.name, RegionCode: c.region, ChecklistType: k, Counts: v, AddedOn: iso(dataTill()),
        Remaining_Target_c: k === "Remaining Target" ? v : 0, Target_Achieved_c: k === "Target Achieved" ? v : 0,
      });
    }
  }
  return out;
});

/* ------------------------------------------------------------------ one-pager aggregates */
export const strengthSeries = memo((): Row[] => {
  const out: Row[] = [];
  const t = dataTill();
  for (let i = 0; i < 800; i++) {
    const d = addDays(t, -i);
    for (const c of CAMPUSES) out.push({ UploadedDate: iso(d), CampusID: c.id, CampusName: c.name, RegionCode: c.region, StrengthCount: campusStrengthOn(c, d) });
  }
  return out;
});
export const sosDaily = memo((): Row[] => {
  const out: Row[] = [];
  const t = dataTill();
  for (let d = addDays(t, -800); d <= t; d = addDays(d, 1)) {
    if (!isSchoolDay(d)) continue;
    const ym = iso(d).slice(0, 7);
    const r = rng(`sosd-${iso(d)}`);
    const monthTotal = CAMPUSES.reduce((a, c) => a + sosOf(c, ym), 0);
    for (const tc of TIER_CODES) {
      const share = tc === "EY" ? 0.3 : tc === "PY" ? 0.36 : tc === "MY" ? 0.24 : tc === "UMY" ? 0.07 : 0.03;
      const v = Math.round((monthTotal / 25) * share * jitter(r, 0.5));
      if (v > 0) out.push({ TierCode: tc, SOSDate: iso(d), Counts: v });
    }
  }
  return out;
});
export const admissionsDaily = memo((): Row[] => {
  const out: Row[] = [];
  for (const ym of monthRange(sampleStartYm(), ymOf(dataTill()))) {
    const total = CAMPUSES.reduce((a, c) => a + monthlyAdmissions(c, ym), 0);
    const first = new Date(`${ym}-01T00:00:00Z`);
    const last = lastDayOfMonth(ym);
    const days: Date[] = [];
    for (let d = first; d <= last; d = addDays(d, 1)) if (d.getUTCDay() !== 0) days.push(d);
    days.filter((d) => d <= dataTill()).forEach((d) => {
      const r = rng(`admd-${iso(d)}`);
      SOURCES.forEach((so, i) => {
        const w = [0.26, 0.22, 0.18, 0.12, 0.08, 0.08, 0.06][i];
        const v = Math.round((total / days.length) * w * jitter(r, 0.5));
        if (v > 0) out.push({ SourceName: so, AdmissionDateRaw: iso(d), Counts: v });
      });
    });
  }
  return out;
});
export const funnelRows = memo((): Row[] =>
  CAMPUSES.flatMap((c) => {
    const rows = dailyRegisterLatest().filter((r) => r.CampusID === c.id);
    const ach = Number(rows.find((r) => r.ChecklistType === "Target Achieved")?.Counts ?? 0);
    const rem = Number(rows.find((r) => r.ChecklistType === "Remaining Target")?.Counts ?? 0);
    return [
      { Category: "Total", CampusID: c.id, CampusName: c.name, Value: ach + rem },
      { Category: "Achieved", CampusID: c.id, CampusName: c.name, Value: ach },
      { Category: "Remaining", CampusID: c.id, CampusName: c.name, Value: rem },
    ] as Row[];
  }));
export const footfallDailyAgg = memo((): Row[] => {
  const m = new Map<string, number>();
  for (const r of footfallRows()) { const k = `${r.VisitTypeName}|${r.AddedOn}`; m.set(k, (m.get(k) ?? 0) + Number(r.Visitors)); }
  return [...m].map(([k, v]) => { const [vt, d] = k.split("|"); return { VisitTypeName: vt, AddedOn: d, Visitors: v }; });
});

/* ------------------------------------------------------------------ parent concern */
const CONCERNS: Record<string, string[]> = {
  "Fee Concern": ["Parent asked about the fee instalment plan.", "Concern about the annual charges increase.", "Voucher amount does not match the agreed fee."],
  "Academic Concern": ["Parent worried about the child's progress in Mathematics.", "Request for extra support before the term exams.", "Homework load felt too heavy for the grade."],
  "Teacher Behaviour": ["Parent reported a strict reaction in class.", "Request to change the section teacher.", "Positive visit, one suggestion on communication."],
  "Transport": ["Van pick-up is late most mornings.", "Request for a route change near the new housing society.", "Driver behaviour concern raised."],
  "Facilities": ["Washrooms need better cleaning.", "Playground equipment needs repair.", "Classroom air conditioning not working."],
  "Safety & Security": ["Gate management during dispersal needs improvement.", "Request for CCTV coverage near the junior block."],
  "Admin Staff": ["Waiting time at reception was long.", "Parent asked for a faster response to emails."],
  Other: ["General feedback shared during the visit."],
};
export const feedbackRows = memo((): Row[] => {
  const out: Row[] = [];
  const t = dataTill();
  let id = 3001;
  for (let d = addDays(t, -420); d <= t; d = addDays(d, 1)) {
    if (!isSchoolDay(d)) continue;
    const r = rng(`fb-${iso(d)}`);
    const n = Math.round(4 * jitter(r, 0.6));
    for (let i = 0; i < n; i++) {
      const c = pick(r, CAMPUSES);
      const type = weighted(r, [["Fee Concern", 22], ["Academic Concern", 24], ["Teacher Behaviour", 12], ["Transport", 12], ["Facilities", 12], ["Safety & Security", 5], ["Admin Staff", 8], ["Other", 5]] as [string, number][]);
      out.push({
        ID: `PC-${id++}`, AddedOn: iso(d), CampusRemarks: pick(r, CONCERNS[type]), FeedbackName: type, RegionCode: c.region,
        ClusterName: cluster(c), ProvinceName: c.province, CampusCityName: c.city, CampusName: c.name,
        RiskStatus: weighted(r, [["High", 12], ["Medium", 30], ["Low", 50], ["", 8]] as [string, number][]), Uploaded_At: iso(t),
      });
    }
  }
  return out;
});

/* ------------------------------------------------------------------ passed students */
export const passedRows = memo((): Row[] => {
  const out: Row[] = [];
  const year = today().getUTCFullYear();
  for (let y = year - 4; y <= year; y++) {
    for (const c of CAMPUSES) {
      const r = rng(`po-${c.id}-${y}`);
      const n = Math.max(2, Math.round((c.base / 11) * 0.55 * jitter(r, 0.25)));
      for (let i = 0; i < n; i++) {
        const passed = new Date(Date.UTC(y, randInt(r, 4, 6), randInt(r, 1, 28)));
        if (passed > today()) continue;
        const adm = addDays(passed, -Math.round(365 * (2 + r() * 8)));
        const fn = pick(r, FIRST), ln = pick(r, LAST);
        out.push({
          studentId: 700000 + out.length, Student_Name: `${fn} ${ln}`, FirstName: fn, LastName: ln, Brand: c.brand, RegionCode: c.region,
          TierName: "Middle Years", TierCode: "MY", cluster_Name: cluster(c), Province: c.province, City_Name: c.city, Campus_Name: c.name,
          Class_Name: "Grade 8", Admission_Date_Raw: iso(adm), ActionDate: iso(passed), Uploaded_At: iso(dataTill()),
        });
      }
    }
  }
  return out;
});

/* ------------------------------------------------------------------ transfers */
export const transferRows = memo((): Row[] => {
  const out: Row[] = [];
  let sid = 910000;
  for (const ym of monthRange(addMonths(ymOf(dataTill()), -20), ymOf(dataTill()))) {
    const first = new Date(`${ym}-01T00:00:00Z`);
    for (const to of CAMPUSES) {
      const { tin } = transfersOf(to, ym);
      for (let i = 0; i < tin; i++) {
        const r = rng(`tx-${to.id}-${ym}-${i}`);
        let from = pick(r, CAMPUSES);
        if (from.id === to.id) from = CAMPUSES[(to.id - 100) % CAMPUSES.length];
        const gi = randInt(r, 0, CLASSES.length - 1);
        const gradeFrom = CLASSES[gi].name, gradeTo = CLASSES[Math.min(CLASSES.length - 1, gi + (r() < 0.2 ? 1 : 0))].name;
        const secFrom = pick(r, ["A", "B", "C"]), secTo = pick(r, ["A", "B", "C"]);
        const created = iso(addDays(first, randInt(r, 0, 27)));
        if (created > iso(dataTill())) continue;
        const base: Row = {
          StudentID: sid++, FullName: `${pick(r, FIRST)} ${pick(r, LAST)}`, FromCampusName: from.name, ToCampusName: to.name,
          FromCampusCityName: from.city, ToCampusCityName: to.city, FromProvinceName: from.province, ToProvinceName: to.province,
          GradeFrom: gradeFrom, GradeTo: gradeTo, SectionFrom: secFrom, SectionTo: secTo, FromRegionCode: from.region, ToRegionCode: to.region,
          BranchFrom: from.brand, BranchTo: to.brand, Createdon: created, Uploaded_At: iso(dataTill()),
        };
        out.push({ ...base, InOut: "IN", Campus: to.name, NetFlow: 1, City: to.city, Province: to.province, Grade: gradeTo, Section: secTo, RegionCode: to.region, Branch: to.brand });
        out.push({ ...base, InOut: "OUT", Campus: from.name, NetFlow: -1, City: from.city, Province: from.province, Grade: gradeFrom, Section: secFrom, RegionCode: from.region, Branch: from.brand });
      }
    }
  }
  return out;
});

/* ------------------------------------------------------------------ employees strength (turnover) */
const DEPT_CODE: Record<string, string> = { Teaching: "TCH", Administration: "ADM", "Support Staff": "SUP", Management: "MGT", "IT & Systems": "IT", "Accounts & Finance": "FIN" };
export const employeeStrengthRows = memo((): Row[] =>
  roster().map((e) => ({
    EmployeeID: e.id, FullName: e.name, EmployeeName: e.name, Gender: e.gender === 1 ? "Male" : "Female", Department: e.dept, DepartmentShortCode: DEPT_CODE[e.dept],
    Designation: e.designation, EmploymentType: e.empType, JobStatus: e.status === "On Job" ? "Active" : e.status === "Probation" ? "Active" : e.status,
    BrandName: e.campus.brand, CampusID: e.campus.id, CampusName: e.campus.name, CampusCityName: e.campus.city, ProvinceName: e.campus.province,
    RegionCode: e.campus.region, JoiningDate: iso(e.joined), LastWorkingDay: e.left ? iso(e.left) : null, Uploaded_At: iso(dataTill()),
    GoogleAccounts: "",
  })));
export const employeeCalcRows = memo((): Row[] => {
  const out: Row[] = [];
  const t = today();
  const endYm = t.getUTCDate() < 8 ? addMonths(ymOf(t), -1) : ymOf(t); // early in a month, show the last complete month
  const months = monthRange(addMonths(endYm, -23), endYm);
  const groups = new Map<string, { e: ReturnType<typeof roster>[number]; list: ReturnType<typeof roster> }>();
  for (const e of roster()) {
    const k = `${e.campus.id}|${e.dept}|${e.empType}|${e.designation}|${e.gender}`;
    (groups.get(k) ?? groups.set(k, { e, list: [] }).get(k)!).list.push(e);
  }
  for (const ym of months) {
    const first = new Date(`${ym}-01T00:00:00Z`);
    const last = lastDayOfMonth(ym) > t ? t : lastDayOfMonth(ym);
    for (const { e, list } of groups.values()) {
      const count = list.filter((x) => x.joined <= last && (!x.left || x.left > last)).length;
      const joiners = list.filter((x) => ymOf(x.joined) === ym).length;
      const leavers = list.filter((x) => x.left && ymOf(x.left) === ym).length;
      if (!count && !joiners && !leavers) continue;
      out.push({
        RegionCode: e.campus.region, ProvinceName: e.campus.province, CampusCityName: e.campus.city, CampusID: e.campus.id, CampusName: e.campus.name,
        BrandName: e.campus.brand, EmploymentType: e.empType, Department: e.dept, DepartmentShortCode: DEPT_CODE[e.dept], Designation: e.designation,
        Gender: e.gender === 1 ? "Male" : "Female", Month: iso(first), EmployeeCount: count, NewJoiners: joiners, Leavers: leavers, GoogleAccounts: "",
      });
    }
  }
  return out;
});

/* ------------------------------------------------------------------ salary */
const SALARY_BAND: Record<string, [number, number]> = {
  Teacher: [62000, 98000], "Senior Teacher": [95000, 140000], "Head of Department": [135000, 190000], "Subject Specialist": [100000, 150000], Coordinator: [110000, 160000],
  "Office Assistant": [42000, 62000], "Admissions Officer": [60000, 90000], Receptionist: [45000, 65000], Administrator: [70000, 105000],
  Peon: [32000, 40000], "Security Guard": [34000, 42000], Driver: [38000, 52000], "Maintenance Staff": [36000, 50000],
  Principal: [260000, 380000], "Vice Principal": [190000, 270000], "Campus Manager": [170000, 240000],
  "IT Officer": [85000, 130000], "Systems Support": [60000, 90000], Accountant: [80000, 125000], "Fee Officer": [55000, 80000],
};
export const salaryRows = memo((): Row[] => {
  const out: Row[] = [];
  const t = today();
  const months = monthRange(addMonths(ymOf(t), -11), ymOf(t));
  const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  for (const ym of months) {
    const last = lastDayOfMonth(ym) > t ? t : lastDayOfMonth(ym);
    for (const e of roster()) {
      if (!(e.joined <= last && (!e.left || e.left > addDays(last, -20)))) continue;
      const r = rng(`sal-${e.id}`);
      const bare = e.designation.replace(/^(Visiting|Part Time) /, "");
      const [lo, hi] = SALARY_BAND[bare] ?? [50000, 80000];
      const yearsIn = Math.max(0, (last.getTime() - e.joined.getTime()) / (365 * 86400000));
      let gross = Math.round((lo + (hi - lo) * Math.min(1, yearsIn / 9 + r() * 0.3)) / 500) * 500;
      if (e.ty === "Part Time") gross = Math.round(gross * 0.5);
      if (e.ty === "Visiting") gross = Math.round(gross * 0.35);
      const tax = gross > 100000 ? Math.round((gross - 100000) * 0.12 + 800) : Math.round(gross * 0.004);
      const pf = e.empType === "Permanent" ? Math.round(gross * 0.05) : 0;
      const hi2 = e.empType === "Permanent" ? 1200 : 0;
      const ded = tax + pf + hi2;
      const type = e.dept === "Management" ? "Management & Corporate" : e.ty === "Visiting" ? "Visiting Faculty" : e.dept === "Teaching" ? (e.empType === "Contract" ? "Contractual Faculty" : "Permanent Faculty") : "Support & Admin Staff";
      out.push({
        EmployeeId: `E${e.id}`, EmployeeName: e.name, EmployeeType: type, Designation: e.designation, Campus: `${e.campus.brand} : ${e.campus.name}`, Department: e.dept,
        PayMonth: `PAY-${LONG[Number(ym.slice(5, 7)) - 1].toUpperCase()}-${ym.slice(0, 4)}`, GrossSalary: gross, TotalGrossSalary: gross, Tax: tax, ProvidentFund: pf,
        HealthInsurance: hi2, TotalDeduction: ded, NetSalary: gross - ded, MonthYearDate: `${ym}-01`, RegionCode: e.campus.region, CampusName: e.campus.name, BranchCode: String(e.campus.id),
      });
    }
  }
  return out;
});

/* ------------------------------------------------------------------ recovery */
const TX = ["Bank Challan Settlement", "Online Payment", "Cash Deposit", "Credit Note Adjustment"];
const ITEMS: [string, number][] = [["Monthly Tuition Fee", 0.74], ["Annual Charges", 0.1], ["Transport Fee", 0.07], ["Examination Fee", 0.05], ["Admission Fee", 0.04]];
const FEE: Record<string, number> = { "Horizon Academy": 17500, "Evergreen Schools": 10800, "Crescent Junior": 7600 };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type Roll = { c: Campus; cl: string; ym: string; st: string; tx: string; n: number; b: number; f: number };
const rollups = memo((): Roll[] => {
  const out: Roll[] = [];
  const cur = ymOf(dataTill());
  for (const ym of monthRange(addMonths(cur, -11), cur)) {
    const age = monthRange(ym, cur).length - 1;
    for (const c of CAMPUSES) {
      const students = campusStrengthOn(c, lastDayOfMonth(ym) > dataTill() ? dataTill() : lastDayOfMonth(ym));
      for (const k of CLASSES) {
        const r = rng(`rec-${c.id}-${k.id}-${ym}`);
        const n = Math.max(1, Math.round(students * classShare(k.w)));
        const fee = FEE[c.brand] * (0.85 + k.id * 0.03);
        const recovered = age === 0 ? 0.55 + r() * 0.12 : age === 1 ? 0.84 + r() * 0.06 : 0.93 + r() * 0.05;
        const parts: [string, number][] = [["Paid In Full", recovered * 0.97], ["Open", (1 - recovered) * 0.97], ["Voided", 0.02], ["Rejected", 0.01]];
        for (const [st, p] of parts) {
          const cnt = Math.round(n * p);
          if (cnt <= 0) continue;
          const txs = st === "Paid In Full" ? TX : ["Unknown"];
          txs.forEach((tx, i) => {
            const share = st === "Paid In Full" ? [0.5, 0.3, 0.12, 0.08][i] : 1;
            const nn = Math.round(cnt * share);
            if (nn <= 0) return;
            out.push({ c, cl: k.name, ym, st, tx, n: nn, b: Math.round(nn * fee * (0.92 + r() * 0.08)), f: st === "Open" ? Math.round(nn * 90 * r()) : Math.round(nn * 15 * r()) });
          });
        }
      }
    }
  }
  return out;
});
const periodLabel = (ym: string) => `${MON[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const periodSort = (ym: string) => Number(ym.slice(0, 4)) * 100 + Number(ym.slice(5, 7));
export const recoveryInvoiceRows = memo((): Row[] =>
  rollups().map((x) => ({ cp: x.c.name, r: x.c.region, cl: x.cl, sub: x.c.brand, p: periodLabel(x.ym), ps: periodSort(x.ym), st: x.st, tx: x.tx, n: x.n, b: x.b, f: x.f })));
export const recoveryItemRows = memo((): Row[] => {
  const out: Row[] = [];
  for (const x of rollups()) {
    if (x.tx !== "Unknown" && x.tx !== TX[0]) continue; // one row set per (campus, class, period, status)
    for (const [it, w] of ITEMS) {
      const n = Math.max(1, Math.round(x.n * (it === "Monthly Tuition Fee" ? 1 : w * 2)));
      out.push({ cp: x.c.name, r: x.c.region, cl: x.cl, sub: x.c.brand, p: periodLabel(x.ym), ps: periodSort(x.ym), st: x.st, it, n, b: Math.round(x.b * w * (x.tx === TX[0] ? 2 : 1)), f: Math.round(x.f * w) });
    }
  }
  return out;
});
export const recoveryStudentRows = memo((): Row[] => {
  const out: Row[] = [];
  const cur = ymOf(dataTill());
  for (const c of CAMPUSES) {
    const r = rng(`rec-stu-${c.id}`);
    for (let i = 0; i < 55; i++) {
      const ym = addMonths(cur, -randInt(r, 0, 5));
      const st = weighted(r, [["Paid In Full", 62], ["Open", 30], ["Voided", 5], ["Rejected", 3]] as [string, number][]);
      const k = pick(r, CLASSES);
      const b = Math.round(FEE[c.brand] * (0.85 + k.id * 0.03) * (0.9 + r() * 0.2));
      out.push({
        adm: `ADM-${c.id}${String(1000 + i * 7 + randInt(r, 0, 6))}`, nm: `${pick(r, FIRST)} ${pick(r, LAST)}`, sub: c.brand, r: c.region, cp: c.name, cl: k.name,
        p: periodLabel(ym), ps: periodSort(ym), st, tx: st === "Paid In Full" ? pick(r, TX) : "Unknown", it: "Monthly Tuition Fee", b, f: st === "Open" ? Math.round(r() * 1200) : 0,
      });
    }
  }
  return out;
});
