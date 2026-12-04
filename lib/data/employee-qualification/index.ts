import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { sampleQualOptions, sampleQualPrev, sampleQualView } from "@/lib/sample/hr";

/*
  Employee Qualification — sample data (see lib/sample/hr.ts).
  Same cleaning as the Looker queries "Employee education clean" + "Employee highest education":
  institute names normalised, duplicates removed, education ranked, one highest record per employee.
  Personal columns (CNIC, names, father, mobile, email, date of birth) are NEVER selected.
*/

export type QualFilters = { region?: string; branch?: string; status?: string; level?: string };

const loadOptions = cached("qual-options", async () => {
  const { o, up, hr } = sampleQualOptions();
  const u = (k: string) => [...new Set(o.map((r) => s(r[k])))].filter((x) => x !== "Unknown").sort();
  return { region: u("r"), branch: o.map((r) => ({ b: s(r.b), r: s(r.r) })).filter((x, i, a) => a.findIndex((y) => y.b === x.b) === i).sort((a, b) => a.b.localeCompare(b.b)), status: ["all", ...u("st")], level: u("e"), dataTill: s(up[0]?.d, ""), hrActive: n(hr[0]?.c) };
});

const loadView = cached("qual-view", async (region: string | null, branch: string | null, status: string | null, level: string | null) => {
  return sampleQualView({ region, branch, status, level });
});

const loadPrev = cached("qual-prev", async (region: string | null, branch: string | null, status: string | null, level: string | null) => {
  return sampleQualPrev({ region, branch, status, level });
});

/** KPI totals about 30 days ago for the same filters. */
export async function getQualificationPrev(f: QualFilters) {
  const raw = await loadPrev(opt(f.region), opt(f.branch), opt(f.status), opt(f.level));
  if (!raw || n(raw.tot.staff) === 0) return null;
  return { staff: n(raw.tot.staff), graduates: n(raw.tot.graduates), masters: n(raw.tot.masters), phd: n(raw.tot.phd), records: n(raw.qd.records), noInstitute: n(raw.qd.noInstitute) };
}

export async function getQualificationView(f: QualFilters) {
  const options = await loadOptions();
  if (!options) return null;
  const raw = await loadView(opt(f.region), opt(f.branch), opt(f.status), opt(f.level));
  if (!raw) return null;
  const t = raw.tot;
  const qd = raw.quality;
  const nv = (rows: Record<string, unknown>[]) => rows.map((r) => ({ name: s(r.name), value: n(r.value) }));
  return {
    meta: { dataTill: options.dataTill },
    options,
    totals: { staff: n(t.staff), graduates: n(t.graduates), masters: n(t.masters), phd: n(t.phd), records: n(qd.records), noDegree: n(qd.noDegree), noInstitute: n(qd.noInstitute), badYear: n(qd.badYear) },
    levels: nv(raw.levels).filter((l) => l.name !== "Unknown"),
    regions: raw.regions.map((r) => ({ name: s(r.name), staff: n(r.staff), masters: n(r.masters) })),
    branches: raw.branches.map((r) => ({ name: s(r.name), staff: n(r.staff), masters: n(r.masters) })),
    institutes: nv(raw.institutes),
    degrees: nv(raw.degrees),
    decade: nv(raw.decade),
  };
}
