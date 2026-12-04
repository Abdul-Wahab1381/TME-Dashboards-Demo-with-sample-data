export const fmt = (n: number | null | undefined) =>
  (typeof n === "number" && Number.isFinite(n) ? n : 0).toLocaleString("en-US");
export const pct = (part: number | null | undefined, total: number | null | undefined, digits = 1) => {
  const p = typeof part === "number" && Number.isFinite(part) ? part : 0;
  const t = typeof total === "number" && Number.isFinite(total) ? total : 0;
  return t === 0 ? "0%" : `${((p / t) * 100).toFixed(digits)}%`;
};
export const pctNum = (part: number | null | undefined, total: number | null | undefined) => {
  const p = typeof part === "number" && Number.isFinite(part) ? part : 0;
  const t = typeof total === "number" && Number.isFinite(total) ? total : 0;
  return t === 0 ? 0 : (p / t) * 100;
};

export function decodeHtmlEntities(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  const str = String(input);
  if (!str.includes("&")) return str;
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

