import { RAMP } from "@/lib/theme";
import { fmt, pctNum } from "@/lib/format";
import type { HeroItem } from "@/components/edu/HeroVisual";

/*
  Turns ranked totals into the 3D hero bars (smallest -> largest, gold = top).
  Used by every dashboard so the hero always looks and behaves the same.
*/
export function heroItems(rows: { name: string; value: number }[], unit: string, max = 6): HeroItem[] {
  const total = rows.reduce((a, r) => a + r.value, 0);
  const top = [...rows].sort((a, b) => b.value - a.value).slice(0, max).sort((a, b) => a.value - b.value);
  return top.map((r, i) => {
    const share = pctNum(r.value, total);
    const last = i === top.length - 1;
    const insight = last ? "Top share" : i === top.length - 2 ? "Strong share" : share >= 10 ? "Solid share" : share >= 2 ? "Small share" : "Very small";
    const color = last ? RAMP[RAMP.length - 1] : RAMP[Math.min(i + Math.max(0, RAMP.length - 1 - top.length), RAMP.length - 2)];
    return { label: r.name, pct: share, color, detail: `${fmt(r.value)} ${unit}`, insight };
  });
}
