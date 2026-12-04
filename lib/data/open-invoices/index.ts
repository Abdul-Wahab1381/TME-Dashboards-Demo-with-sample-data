import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { sampleInvoiceOptions, sampleInvoiceView } from "@/lib/sample/ops";

/*
  NSE Open Invoices — live from sample data (Invoices_Recovery_Data.Invoices_Detailed_Data).
  The table has one row per invoice LINE (fee items, concessions, late fee). We roll lines up to one row per invoice:
   amount = sum of lines, overdue = invoice overdue balance, status = invoice status.
  Looker extras kept: Fine_Amount (lines between 1 and 2000) and RegionCode from Service_Hub.Tickets.
  Student names and admission numbers are NOT selected.
*/

export type InvFilters = { brand?: string; campus?: string; month?: string; status?: string };

const loadOptions = cached("inv-options", async () => {
  const { o, m, up } = sampleInvoiceOptions();
  return {
    brand: [...new Set(o.map((r) => s(r.b)))].sort(),
    campus: o.map((r) => ({ c: s(r.c), b: s(r.b) })).sort((a, b) => a.c.localeCompare(b.c)),
    month: m.map((r) => s(r.ym)),
    status: ["Open", "Paid In Full", "Voided", "Pending Approval", "Rejected"],
    dataTill: s(up[0]?.d, ""),
  };
});

const loadView = cached("inv-view", async (brand: string | null, campus: string | null, month: string | null, status: string | null) => {
  const { tot, st, monthly, camp, cls, conc, brandRows } = sampleInvoiceView({ brand, campus, month, status });
  return { tot: tot[0] ?? {}, st, monthly, camp, cls, conc, brandRows };
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

export async function getInvoicesView(f: InvFilters) {
  const options = await loadOptions();
  if (!options) return null;
  const raw = await loadView(opt(f.brand), opt(f.campus), opt(f.month), opt(f.status));
  if (!raw) return null;
  const t = raw.tot;
  return {
    meta: { dataTill: options.dataTill },
    options,
    totals: {
      invoices: n(t.invoices), open: n(t.open), openAmt: n(t.openAmt), overdue: n(t.overdue), paid: n(t.paid), paidAmt: n(t.paidAmt),
      voided: n(t.voided), lateFee: n(t.lateFee), fine: n(t.fine), concession: n(t.concession),
    },
    status: raw.st.map((r) => ({ name: s(r.name), value: n(r.value) })),
    monthly: raw.monthly.map((r) => ({ month: MONTHS[Number(s(r.ym).slice(5, 7)) - 1], paid: Math.round(n(r.paid) / 1e6), open: Math.round(n(r.open) / 1e6) })),
    camp: raw.camp.map((r) => ({ name: s(r.name).split(' : ').pop() ?? s(r.name), open: n(r.open), openAmt: n(r.openAmt), rate: n(r.rate) })),
    cls: raw.cls.map((r) => ({ name: s(r.name), value: n(r.value) })).filter((r) => r.name !== 'Unknown'),
    conc: raw.conc.map((r) => ({ name: s(r.name), value: n(r.value) })),
    brand: raw.brandRows.map((r) => ({ name: s(r.name), value: n(r.value) })),
  };
}
