import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { sampleRegOptions, sampleRegView } from "@/lib/sample/ops";
import { startMonth } from "@/lib/forecast";

/*
  NSE Daily Registration — live from sample data (Footfall_and_Daily_Reg_Data.Daily_Register).
  Each campus submits one row per checklist item per day (walk-ins, calls, tours, paid admissions ...).
  Looker data sources kept:
   - "Daily_Register": all rows (daily activity)
   - "Daily_Register By Latest Added Date": each campus's latest day -> Target Achieved / Remaining Target
*/

export type RegFilters = { month?: string; region?: string; campus?: string };

const FUNNEL = [
  ["Total Calls Made", "Calls made"],
  ["No. of Appointment Booked", "Appointments"],
  ["No. of Walkins", "Walk-ins"],
  ["No. of Campus Tour", "Campus tours"],
  ["No. of Assessment Taken", "Assessments"],
  ["No. of Bill Generated", "Bills generated"],
  ["No. of Paid Admissions", "Paid admissions"],
] as const;

const loadOptions = cached("reg-options", async () => {
  const { o, m } = sampleRegOptions();
  return {
    region: [...new Set(o.map((r) => s(r.r)))].filter((x) => x !== "Unknown").sort(),
    campus: o.map((r) => ({ c: s(r.c), r: s(r.r) })).sort((a, b) => a.c.localeCompare(b.c)),
    month: m.map((r) => s(r.ym)),
    dataTill: s(m[0]?.last, ""),
  };
});

const loadView = cached("reg-view-2", async (month: string, region: string | null, campus: string | null) => {
  const { items, daily, camp, latest, monthly, sysAdmCamp, sysAdmMonth, sysSos, sysTr } = sampleRegView(month, region, campus);
  return { items, daily, camp, latest, monthly, sysAdmCamp, sysAdmMonth, sysSos, sysTr };
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

export async function getRegistrationView(f: RegFilters) {
  const options = await loadOptions();
  if (!options) return null;
  // in the first week of a month open on the last complete month, not on 1-7 days of data
  const defaultMonth = startMonth(options.month);
  const month = f.month && options.month.includes(f.month) ? f.month : defaultMonth;
  if (!month) return null;
  const raw = await loadView(month, opt(f.region), opt(f.campus));
  if (!raw) return null;
  const item = (k: string) => n(raw.items.find((r) => r.k === k)?.v);
  const latest = raw.latest.map((r) => ({ name: s(r.name), last: s(r.last), achieved: n(r.achieved), remaining: n(r.remaining), strength: n(r.strength) }));
  const achieved = latest.reduce((a, r) => a + r.achieved, 0);
  const remaining = latest.reduce((a, r) => a + r.remaining, 0);
  const sysPaid = raw.sysAdmCamp.reduce((a, r) => a + n(r.v), 0);
  const sysPaidByCampus = new Map(raw.sysAdmCamp.map((r) => [s(r.name), n(r.v)]));
  const sysByYm = new Map(raw.sysAdmMonth.map((r) => [s(r.ym), n(r.v)]));
  const tr = (io: string) => n(raw.sysTr.find((r) => r.io === io)?.v);
  return {
    meta: { dataTill: options.dataTill, month, defaultMonth },
    options,
    // funnel steps 1-6 are self-reported by campuses; the last step uses system admissions
    funnel: FUNNEL.map(([k, label]) => ({ name: label, value: k === "No. of Paid Admissions" ? sysPaid : item(k) })),
    totals: {
      walkins: item("No. of Walkins"), paid: sysPaid, reportedPaid: item("No. of Paid Admissions"), calls: item("Total Calls Made"), tours: item("No. of Campus Tour"),
      assessments: item("No. of Assessment Taken"), appointments: item("No. of Appointment Booked"), bills: item("No. of Bill Generated"),
      sos: n(raw.sysSos[0]?.v), reportedSos: item("No. of SOS"), tin: tr("IN"), tout: tr("OUT"),
      achieved, remaining, target: achieved + remaining,
    },
    daily: raw.daily.map((r) => ({ day: s(r.d).slice(8, 10), walkins: n(r.walkins) })),
    /** System paid admissions per month (YYYY-MM), incl. one year back, for the seasonal forecast. */
    paidByYm: Object.fromEntries(sysByYm) as Record<string, number>,
    monthly: raw.monthly.map((r) => {
      const ym = s(r.ym);
      const prevYm = `${Number(ym.slice(0, 4)) - 1}${ym.slice(4)}`;
      return { month: MONTHS[Number(ym.slice(5, 7)) - 1], ym, walkins: n(r.walkins), paid: sysByYm.get(ym) ?? 0, paidPrevYear: sysByYm.get(prevYm) ?? 0 };
    }),
    camp: raw.camp.map((r) => ({ name: s(r.name), walkins: n(r.walkins), paid: sysPaidByCampus.get(s(r.name)) ?? 0, reportedPaid: n(r.paid), calls: n(r.calls), tours: n(r.tours) }))
      .sort((a, b) => b.paid - a.paid),
    latest: latest.sort((a, b) => (b.achieved / Math.max(1, b.achieved + b.remaining)) - (a.achieved / Math.max(1, a.achieved + a.remaining))),
  };
}
