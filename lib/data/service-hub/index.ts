import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { sampleTicketOptions, sampleTicketView } from "@/lib/sample/ops";

/*
  NSE Service Hub Tickets â€” live from sample data (Service_Hub.Tickets).
  The table keeps a full copy every upload (159 copies), so we read ONLY the latest upload
  = the current status of every ticket (Looker read all copies).
*/

export type TicketFilters = { region?: string; department?: string; campus?: string; state?: string; period?: string };

/** Days between the newest ticket and today; above 7 the page shows a stale-data warning. */
export const STALE_AFTER_DAYS = 7;
const WHERE = `(@region IS NULL OR RegionCode = @region) AND (@department IS NULL OR DepartmentName = @department)
  AND (@campus IS NULL OR CampusName = @campus) AND (@state IS NULL OR state = @state)`;
const loadOptions = cached("tickets-options-2", async () => {
  const { o, up } = sampleTicketOptions();
  const u = (k: string) => [...new Set(o.map((r) => s(r[k])))].sort();
  return { region: u("r"), department: u("d"), campus: u("c"), state: ["Open", "In progress", "On hold", "Resolved"], dataTill: s(up[0]?.d, ""), uploaded: s(up[0]?.u, ""), staleDays: n(up[0]?.lag) };
});

const loadView = cached("tickets-view-3", async (region: string | null, department: string | null, campus: string | null, state: string | null, pfrom: string | null, pto: string | null) => {
  const { tot, month, dept, cat, camp, st, aging, oldest } = sampleTicketView({ region, department, campus, state, pfrom, pto });
  return { tot: tot[0] ?? {}, month, dept, cat, camp, st, aging, oldest };
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/*
  Turn the period filter into a CreatedDate range. Values match the page's dropdown:
  "all", "3m" (latest 3 months), "6m" (latest 6 months) or a month label such as "Jun 26".
  No / unknown value = "3m", the page's default.
*/
function periodRange(period: string | undefined, dataTill: string): { from: string | null; to: string | null } {
  const ymd = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); // m is 0-based, may overflow
  const p = (period ?? "").trim();
  if (p === "all") return { from: null, to: null };
  const mm = /^([A-Za-z]{3}) (\d{2})$/.exec(p);
  if (mm) {
    const mi = MONTHS.indexOf(mm[1]);
    if (mi >= 0) {
      const y = 2000 + Number(mm[2]);
      return { from: ymd(y, mi), to: ymd(y, mi + 1) };
    }
  }
  const last = /^(\d{4})-(\d{2})/.exec(dataTill);
  if (!last) return { from: null, to: null };
  const y = Number(last[1]);
  const m = Number(last[2]) - 1;
  const back = p === "6m" ? 5 : 2;
  return { from: ymd(y, m - back), to: ymd(y, m + 1) };
}

export async function getTicketsView(f: TicketFilters) {
  const options = await loadOptions();
  if (!options) return null;
  const range = periodRange(f.period, options.dataTill);
  const raw = await loadView(opt(f.region), opt(f.department), opt(f.campus), opt(f.state), range.from, range.to);
  if (!raw) return null;
  const t = raw.tot;
  const order = ["0-7 days", "8-30 days", "31-90 days", "90+ days"];
  return {
    meta: { dataTill: options.dataTill, staleDays: options.staleDays, stale: options.staleDays > STALE_AFTER_DAYS },
    options,
    totals: { total: n(t.total), resolved: n(t.resolved), open: n(t.open), inprog: n(t.inprog), hold: n(t.hold), stale: n(t.stale), redflag: n(t.redflag), tat: n(t.tat) },
    month: raw.month.map((r) => ({ month: `${MONTHS[Number(s(r.ym).slice(5, 7)) - 1]} ${s(r.ym).slice(2, 4)}`, created: n(r.created), resolved: n(r.resolved) })),
    dept: raw.dept.map((r) => ({ name: s(r.name), total: n(r.total), open: n(r.open), tat: n(r.tat) })),
    cat: raw.cat.map((r) => ({ name: s(r.name), total: n(r.total), open: n(r.open) })),
    camp: raw.camp.map((r) => ({ name: s(r.name), total: n(r.total), open: n(r.open) })),
    state: raw.st.map((r) => ({ name: s(r.name), value: n(r.value) })),
    aging: order.map((name) => ({ name, value: n(raw.aging.find((r) => r.name === name)?.value) })),
    oldest: raw.oldest.map((r) => ({ id: n(r.id), campus: s(r.campus), dept: s(r.dept), cat: s(r.cat), status: s(r.status), created: s(r.created), age: n(r.age) })),
  };
}
