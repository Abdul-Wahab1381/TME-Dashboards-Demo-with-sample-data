import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { sampleCertMeta, sampleCertRows } from "@/lib/sample/hr";

/*
  Employee Certification — live from sample data (HRMS.Employees_Certification, latest upload).
  The table keeps a full copy every upload, so only the latest upload is read.
  Certificate names are typed by hand ("Northstar Academy", "Microsoft", "N/A"...), so they are grouped into
  categories; repeated rows (same employee, certificate, awarding body and year) count once.
  Personal columns (CNIC, names, father name, phone, emails, marital status) are NEVER selected.
  Cost rule: ONE query (about 80 MB) loads the cleaned rows, cached 12 hours; every filter runs in code.
*/

export type CertFilters = { province?: string; brand?: string; branch?: string; status?: string; category?: string };

type CertRow = { e: number; d: string; br: string; b: string; p: string; st: string; g: number; c: string; bo: string | null; y: number | null };

/* Rows are stored column by column (text as a list of unique values + an index per row) so the cache stays small. */
type Packed = { n: number; dict: Record<string, string[]>; idx: Record<string, number[]>; e: number[]; g: number[]; y: number[] };
const TEXT_KEYS = ["d", "br", "b", "p", "st", "c", "bo"] as const;

/** "now" = latest upload; "prev" = the upload from about 30 days ago, for "vs 30 days ago". */
type Snapshot = "now" | "prev";

const loadRows = cached("cert-rows-2", async (snapshot: Snapshot): Promise<Packed> => {
  const rows = sampleCertRows(snapshot);
  const packed: Packed = { n: rows.length, dict: {}, idx: {}, e: [], g: [], y: [] };
  for (const k of TEXT_KEYS) {
    const pos = new Map<string, number>();
    const dict: string[] = [];
    packed.idx[k] = rows.map((r) => {
      const v = r[k] === null || r[k] === undefined ? "" : String(r[k]).trim();
      let i = pos.get(v);
      if (i === undefined) { i = dict.length; dict.push(v); pos.set(v, i); }
      return i;
    });
    packed.dict[k] = dict;
  }
  packed.e = rows.map((r) => n(r.e));
  packed.g = rows.map((r) => n(r.g));
  packed.y = rows.map((r) => (r.y === null || r.y === undefined ? 0 : n(r.y)));
  return packed;
}, { compress: true });

function unpack(p: Packed): CertRow[] {
  const out: CertRow[] = [];
  for (let i = 0; i < p.n; i++) {
    const t = (k: (typeof TEXT_KEYS)[number]) => p.dict[k][p.idx[k][i]];
    out.push({ e: p.e[i], d: s(t("d")), br: s(t("br")), b: s(t("b")), p: s(t("p")), st: s(t("st")), g: p.g[i], c: t("c"), bo: t("bo") || null, y: p.y[i] || null });
  }
  return out;
}

const loadMeta = cached("cert-meta-1", async () => {
  const { d, hrByBrand } = sampleCertMeta();
  return { dataTill: d, hrByBrand };
});

const INACTIVE = new Set(["Resigned", "Terminated"]);
const uniqSorted = (xs: string[]) => [...new Set(xs)].filter((x) => x && x !== "Unknown").sort();
const distinct = (rows: CertRow[]) => new Set(rows.map((r) => r.e)).size;

function groupBy<K>(rows: CertRow[], key: (r: CertRow) => K) {
  const m = new Map<K, CertRow[]>();
  for (const r of rows) { const k = key(r); const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); }
  return m;
}

export async function getCertificationView(f: CertFilters, snapshot: Snapshot = "now") {
  const [packed, meta] = await Promise.all([loadRows(snapshot), loadMeta()]);
  if (!packed || !meta) return null;
  const all = unpack(packed);

  const province = opt(f.province), brand = opt(f.brand), branch = opt(f.branch), status = opt(f.status), category = opt(f.category);
  const statusOk = (r: CertRow) => (status === null ? !INACTIVE.has(r.st) : status === "all" ? true : r.st === status);
  const rows = all.filter((r) =>
    statusOk(r) && (!province || r.p === province) && (!brand || r.b === brand) && (!branch || r.br === branch) && (!category || r.c === category));

  const thisYear = new Date().getFullYear();
  const validYear = (y: number | null) => y !== null && y <= thisYear;
  const staff = distinct(rows);
  const hrActive = Object.values(meta.hrByBrand).reduce((t, x) => t + x, 0);

  const options = {
    province: uniqSorted(all.map((r) => r.p)),
    brand: uniqSorted(all.map((r) => r.b)),
    branch: [...groupBy(all, (r) => r.br).entries()].filter(([b]) => b !== "Unknown")
      .map(([b, rs]) => ({ b, brand: rs[0].b, p: rs[0].p })).sort((a, b) => a.b.localeCompare(b.b)),
    status: ["all", ...uniqSorted(all.map((r) => r.st))],
    category: uniqSorted(all.map((r) => r.c)),
    hrActive,
  };

  const byCat = [...groupBy(rows, (r) => r.c).entries()].map(([name, rs]) => ({ name, value: rs.length, staff: distinct(rs) }))
    .sort((a, b) => b.value - a.value);
  const bodies = [...groupBy(rows.filter((r) => r.bo), (r) => r.bo as string).entries()]
    .map(([name, rs]) => ({ name, value: rs.length })).sort((a, b) => b.value - a.value).slice(0, 10);
  const years = [...groupBy(rows.filter((r) => r.y !== null && r.y >= thisYear - 9 && r.y <= thisYear), (r) => r.y as number).entries()]
    .map(([y, rs]) => ({ name: String(y), value: rs.length })).sort((a, b) => a.name.localeCompare(b.name));
  const brands = [...groupBy(rows, (r) => r.b).entries()]
    .map(([name, rs]) => ({ name, staff: distinct(rs), certs: rs.length, hr: meta.hrByBrand[name] ?? 0 })).sort((a, b) => b.staff - a.staff);
  const branches = [...groupBy(rows, (r) => r.br).entries()]
    .map(([name, rs]) => ({ name, staff: distinct(rs), certs: rs.length })).sort((a, b) => b.staff - a.staff);
  const gender = [...groupBy(rows, (r) => (r.g === 1 ? "Male" : r.g === 2 ? "Female" : "Not recorded")).entries()]
    .map(([name, rs]) => ({ name, value: distinct(rs) })).sort((a, b) => b.value - a.value);
  const departments = [...groupBy(rows, (r) => r.d).entries()]
    .map(([name, rs]) => ({ name, value: distinct(rs) })).sort((a, b) => b.value - a.value).slice(0, 8);

  return {
    meta: { dataTill: meta.dataTill },
    options,
    totals: {
      certs: rows.length,
      staff,
      inhouse: rows.filter((r) => r.c === "NSE in-house training").length,
      notGiven: rows.filter((r) => r.c === "Not given").length,
      noBody: rows.filter((r) => !r.bo).length,
      noYear: rows.filter((r) => !validYear(r.y)).length,
      recentStaff: distinct(rows.filter((r) => r.y !== null && r.y >= thisYear - 2 && r.y <= thisYear)),
    },
    categories: byCat,
    bodies,
    years,
    brands,
    branches,
    gender,
    departments,
  };
}
