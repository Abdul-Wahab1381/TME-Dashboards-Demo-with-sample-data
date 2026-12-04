/*
  Column-by-column packing for big cached snapshots: text columns become a list of unique values plus an
  index per row (names repeat a lot), number columns plain arrays. Keeps tens of thousands of rows under the
  2 MB cache limit, so one load can be cached and every filter runs in code.
*/
export type Packed = { n: number; text: Record<string, { dict: string[]; idx: number[] }>; num: Record<string, number[]> };

export function packRows(rows: Record<string, unknown>[], textKeys: readonly string[], numKeys: readonly string[]): Packed {
  const out: Packed = { n: rows.length, text: {}, num: {} };
  for (const k of textKeys) {
    const pos = new Map<string, number>();
    const dict: string[] = [];
    const idx = rows.map((r) => {
      const v = r[k] === null || r[k] === undefined ? "" : String(r[k]);
      let i = pos.get(v);
      if (i === undefined) { i = dict.length; dict.push(v); pos.set(v, i); }
      return i;
    });
    out.text[k] = { dict, idx };
  }
  for (const k of numKeys) out.num[k] = rows.map((r) => Number(r[k] ?? 0) || 0);
  return out;
}

export function unpackRows<T>(p: Packed): T[] {
  const out: Record<string, unknown>[] = Array.from({ length: p.n }, () => ({}));
  for (const [k, col] of Object.entries(p.text)) col.idx.forEach((i, r) => { out[r][k] = col.dict[i]; });
  for (const [k, col] of Object.entries(p.num)) col.forEach((v, r) => { out[r][k] = v; });
  return out as unknown as T[];
}
