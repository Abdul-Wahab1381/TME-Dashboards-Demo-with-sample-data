"use client";

import { useId, useState } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart,
  ReferenceLine, ResponsiveContainer, Sector, Tooltip, XAxis, YAxis,
} from "recharts";
import { decodeHtmlEntities } from "@/lib/format";
import { CHART, CHART_LIGHT, INK } from "@/lib/theme";

/* Shared charts for EVERY dashboard: gradients, hover focus, multi-line Y-axis ticks, Top 10 | All toggle. */

export function TopAllToggle({
  total,
  limit = 10,
  showAll,
  onToggle,
}: {
  total: number;
  limit?: number;
  showAll: boolean;
  onToggle: (next: boolean) => void;
}) {
  if (total <= limit) return null;
  return (
    <div className="top-all-toggle" role="group" aria-label="Chart row limit">
      <button
        type="button"
        className={`top-all-btn ${!showAll ? "active" : ""}`}
        onClick={() => onToggle(false)}
      >
        Top {limit}
      </button>
      <button
        type="button"
        className={`top-all-btn ${showAll ? "active" : ""}`}
        onClick={() => onToggle(true)}
      >
        All ({total})
      </button>
    </div>
  );
}

export interface MultiLineTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  maxCharsPerLine?: number;
  maxLines?: number;
  fontSize?: number;
}

/**
 * Clean multi-line SVG tick renderer for horizontal bar chart Y-axes so full campus/category
 * names (e.g. "Future World School DHA", "RMS Federal B Area Campus") wrap legibly instead of truncating.
 */
export function MultiLineYAxisTick({
  x = 0,
  y = 0,
  payload,
  maxCharsPerLine = 22,
  maxLines = 2,
  fontSize = 12,
}: MultiLineTickProps) {
  const raw = decodeHtmlEntities(String(payload?.value ?? "").trim());
  if (!raw) return null;

  const words = raw.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const finalLines = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    const overflow = lines.slice(maxLines - 1).join(" ");
    finalLines[maxLines - 1] =
      overflow.length > maxCharsPerLine + 3
        ? `${overflow.slice(0, maxCharsPerLine + 1)}…`
        : overflow;
  }

  const lineHeight = fontSize + 2.5;
  const startOffset = -((finalLines.length - 1) * lineHeight) / 2;

  return (
    <g transform={`translate(${x},${y})`}>
      <title>{raw}</title>
      <text
        x={-6}
        y={0}
        textAnchor="end"
        fill={INK.soft}
        fontSize={fontSize}
        fontWeight={600}
      >
        {finalLines.map((ln, idx) => (
          <tspan
            key={idx}
            x={-6}
            dy={idx === 0 ? startOffset + fontSize * 0.34 : lineHeight}
          >
            {ln}
          </tspan>
        ))}
      </text>
    </g>
  );
}

type TipProps = { active?: boolean; payload?: { name?: string; value?: number }[]; label?: string | number; unit?: string; total?: number };

function Tip({ active, payload, label, unit = "", total }: TipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const v = Number(p.value ?? 0);
  return (
    <div className="tip">
      <div className="tip-title">{decodeHtmlEntities(String(label ?? p.name ?? ""))}</div>
      <div className="tip-row"><span>{unit || "Value"}</span><b>{v.toLocaleString("en-US")}</b></div>
      {total ? <div className="tip-row"><span>Share</span><b>{((v / total) * 100).toFixed(1)}%</b></div> : null}
    </div>
  );
}

const axis = { stroke: INK.muted, fontSize: 12, tickLine: false, axisLine: false } as const;
const lighten = (hex: string) => {
  const i = (CHART as readonly string[]).indexOf(hex);
  return i >= 0 ? CHART_LIGHT[i] : hex;
};

/* ---------- Area trend ---------- */
export function AreaTrend({ data, x, y, unit, height = 280 }: { data: Record<string, unknown>[]; x: string; y: string; unit: string; height?: number }) {
  const id = useId().replace(/:/g, "");
  const safeData = Array.isArray(data) ? data : [];
  if (safeData.length === 0) {
    return <div className="empty">No Data</div>;
  }
  const values = safeData.map((d) => Number(d?.[y] ?? 0));
  const nonZero = values.filter((v) => v > 0);
  const avg = nonZero.length ? Math.round(nonZero.reduce((a, b) => a + b, 0) / nonZero.length) : 0;
  const showPointLabels = safeData.length <= 10;

  return (
    <div className="chart-flex-stage" style={{ minHeight: height }}>
      <div className="chart-flex-inner">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
          <AreaChart data={safeData} margin={{ top: 28, right: 20, left: -4, bottom: 8 }}>
            <defs>
              <linearGradient id={`fill${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART[0]} style={{ stopColor: CHART[0] }} stopOpacity={0.32} />
                <stop offset="70%" stopColor={CHART[0]} style={{ stopColor: CHART[0] }} stopOpacity={0.06} />
                <stop offset="100%" stopColor={CHART[0]} style={{ stopColor: CHART[0] }} stopOpacity={0} />
              </linearGradient>
              <linearGradient id={`stroke${id}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={CHART_LIGHT[0]} style={{ stopColor: CHART_LIGHT[0] }} />
                <stop offset="100%" stopColor={CHART[0]} style={{ stopColor: CHART[0] }} />
              </linearGradient>
              <filter id={`glow${id}`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <CartesianGrid vertical={false} stroke={INK.grid} strokeDasharray="3 6" />
            <XAxis dataKey={x} {...axis} />
            <YAxis {...axis} width={44} domain={[0, (dataMax: number) => Math.max(1, Math.ceil((Number(dataMax) || 0) * 1.18))]} />
            <Tooltip content={<Tip unit={unit} />} cursor={{ stroke: CHART[1], strokeWidth: 1.5, strokeDasharray: "4 4" }} />
            {avg > 0 && (
              <ReferenceLine
                y={avg}
                stroke={CHART[1]}
                strokeDasharray="5 5"
                strokeOpacity={0.75}
                label={{
                  value: `Avg ${avg}`,
                  position: "insideTopRight",
                  dy: -6,
                  fill: "var(--b)",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              />
            )}
            <Area
              type="monotone"
              dataKey={y}
              stroke={`url(#stroke${id})`}
              strokeWidth={3}
              fill={`url(#fill${id})`}
              filter={`url(#glow${id})`}
              animationDuration={1200}
              animationEasing="ease-out"
              dot={{ r: 4, fill: INK.surface, stroke: CHART[0], strokeWidth: 2 }}
              activeDot={{ r: 7, fill: CHART[1], stroke: INK.surface, strokeWidth: 3 }}
            >
              {showPointLabels && (
                <LabelList dataKey={y} position="top" offset={10} style={{ fill: INK.soft, fontSize: 12, fontWeight: 800 }} />
              )}
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ---------- Column bars ---------- */
export function Columns({ data, unit, color = CHART[0], highlightMax = true, height = 270 }: { data: { name: string; value: number }[]; unit: string; color?: string; highlightMax?: boolean; height?: number }) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const safeData = Array.isArray(data) ? data.map((d) => ({ ...d, name: decodeHtmlEntities(d.name) })) : [];
  const total = safeData.reduce((s, d) => s + (Number(d?.value) || 0), 0);
  if (safeData.length === 0 || total === 0) {
    return <div className="empty">No Data</div>;
  }
  const max = Math.max(0, ...safeData.map((d) => Number(d?.value) || 0));

  return (
    <div className={height > 260 ? "chart-flex-stage columns-stage tall" : "chart-flex-stage columns-stage"} style={{ minHeight: height }}>
      <div className="chart-flex-inner">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
          <BarChart data={safeData} margin={{ top: 30, right: 16, left: -4, bottom: 8 }} barCategoryGap="24%"
            onMouseMove={(s) => setHover(typeof s?.activeTooltipIndex === "number" ? s.activeTooltipIndex : null)}
            onMouseLeave={() => setHover(null)}>
            <defs>
              <linearGradient id={`main${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={lighten(color)} style={{ stopColor: lighten(color) }} />
                <stop offset="100%" stopColor={color} style={{ stopColor: color }} />
              </linearGradient>
              <linearGradient id={`hi${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART_LIGHT[1]} style={{ stopColor: CHART_LIGHT[1] }} />
                <stop offset="100%" stopColor={CHART[1]} style={{ stopColor: CHART[1] }} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={INK.grid} strokeDasharray="3 6" />
            <XAxis dataKey="name" {...axis} interval={0} fontSize={12} />
            <YAxis {...axis} width={44} domain={[0, (dataMax: number) => Math.max(1, Math.ceil((Number(dataMax) || 0) * 1.18))]} />
            <Tooltip content={<Tip unit={unit} total={total} />} cursor={false} />
            <Bar dataKey="value" radius={[8, 8, 3, 3]} maxBarSize={46} animationDuration={900} animationEasing="ease-out"
              background={{ fill: "var(--surface-2)", radius: 8 }}>
              {safeData.map((d, i) => (
                <Cell key={`${d.name}-${i}`}
                  fill={highlightMax && d.value === max ? `url(#hi${id})` : `url(#main${id})`}
                  fillOpacity={hover === null || hover === i ? 1 : 0.4}
                  style={{ transition: "fill-opacity 0.25s" }} />
              ))}
              <LabelList dataKey="value" position="top" offset={7} style={{ fill: INK.soft, fontSize: 12, fontWeight: 800 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ---------- Donut with hover focus ---------- */
type SectorProps = { cx: number; cy: number; innerRadius: number; outerRadius: number; startAngle: number; endAngle: number; fill: string };
function ActiveSlice(p: unknown) {
  const s = p as SectorProps;
  return (
    <g>
      <Sector {...s} outerRadius={s.outerRadius + 7} style={{ filter: "drop-shadow(0 6px 12px rgba(10,27,61,0.18))" }} />
      <Sector {...s} innerRadius={s.outerRadius + 10} outerRadius={s.outerRadius + 13} />
    </g>
  );
}

export function Donut({ data, colors, centerLabel, unit: _unit, height = 270 }: { data: { name: string; value: number }[]; colors: string[]; centerLabel: string; unit: string; height?: number }) {
  void _unit;
  const id = useId().replace(/:/g, "");
  const [active, setActive] = useState<number | undefined>(undefined);
  const safeData = Array.isArray(data) ? data.map((d) => ({ ...d, name: decodeHtmlEntities(d.name) })) : [];
  const total = safeData.reduce((s, d) => s + (Number(d?.value) || 0), 0);
  if (safeData.length === 0 || total === 0) {
    return <div className="empty">No Data</div>;
  }
  const focus = active !== undefined ? safeData[active] : undefined;

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", gap: 12 }}>
      <div className={height > 250 ? "chart-flex-stage donut-stage tall" : "chart-flex-stage donut-stage"} style={{ minHeight: height }}>
        <div className="chart-flex-inner">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
            <PieChart>
              <defs>
                {colors.map((c, i) => (
                  <linearGradient key={i} id={`slice${id}${i}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={lighten(c)} style={{ stopColor: lighten(c) }} />
                    <stop offset="100%" stopColor={c} style={{ stopColor: c }} />
                  </linearGradient>
                ))}
              </defs>
              <Pie data={safeData} dataKey="value" nameKey="name" innerRadius="56%" outerRadius="82%" paddingAngle={2} cornerRadius={6}
                stroke="none" startAngle={90} endAngle={-270} animationDuration={900} animationEasing="ease-out"
                activeIndex={active} activeShape={ActiveSlice}
                onMouseEnter={(_, i) => setActive(i)} onMouseLeave={() => setActive(undefined)}>
                {safeData.map((d, i) => <Cell key={`${d.name}-${i}`} fill={`url(#slice${id}${i % Math.max(1, colors.length)})`} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", textAlign: "center" }}>
          <div>
            <div className="num" style={{ fontSize: 25, fontWeight: 800, transition: "all .2s" }}>
              {focus ? `${total ? ((focus.value / total) * 100).toFixed(1) : 0}%` : total.toLocaleString("en-US")}
            </div>
            <div style={{ fontSize: 12, color: INK.muted, fontWeight: 700 }}>{focus ? focus.name : centerLabel}</div>
          </div>
        </div>
      </div>
      <div className="legend" style={{ justifyContent: "center", marginTop: "auto" }}>
        {safeData.map((d, i) => (
          <span key={`${d.name}-${i}`} className="legend-item" style={{ opacity: active === undefined || active === i ? 1 : 0.45, cursor: "default", transition: "opacity .2s" }}
            onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(undefined)}>
            <span className="swatch" style={{ background: colors[i % Math.max(1, colors.length)] }} />
            {d.name} · <b className="num">{(Number(d.value) || 0).toLocaleString("en-US")}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- Two series side by side (e.g. this year vs last year) ---------- */
function CompareTip({ active, payload, label }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tip">
      <div className="tip-title">{decodeHtmlEntities(String(label ?? ""))}</div>
      {payload.map((p, idx) => (
        <div key={p.name ?? idx} className="tip-row">
          <span>{decodeHtmlEntities(String(p.name ?? "Value"))}</span>
          <b>{Number(p.value ?? 0).toLocaleString("en-US")}</b>
        </div>
      ))}
    </div>
  );
}

export function CompareBars({ data, x, a, b, aLabel, bLabel, height = 270 }: { data: Record<string, unknown>[]; x: string; a: string; b: string; aLabel: string; bLabel: string; height?: number }) {
  const id = useId().replace(/:/g, "");
  const safeData = Array.isArray(data) ? data : [];
  if (safeData.length === 0 || safeData.every((d) => (Number(d?.[a]) || 0) === 0 && (Number(d?.[b]) || 0) === 0)) {
    return <div className="empty">No Data</div>;
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", gap: 10 }}>
      <div className="chart-flex-stage" style={{ minHeight: height }}>
        <div className="chart-flex-inner">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180}>
            <BarChart data={safeData} margin={{ top: 26, right: 16, left: -4, bottom: 8 }} barCategoryGap="22%" barGap={3}>
              <defs>
                <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={CHART_LIGHT[0]} style={{ stopColor: CHART_LIGHT[0] }} /><stop offset="100%" stopColor={CHART[0]} style={{ stopColor: CHART[0] }} /></linearGradient>
                <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#94a3b8" stopOpacity={0.75} /><stop offset="100%" stopColor="#64748b" stopOpacity={0.55} /></linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={INK.grid} strokeDasharray="3 6" />
              <XAxis dataKey={x} {...axis} interval="preserveStartEnd" />
              <YAxis {...axis} width={44} domain={[0, (dataMax: number) => Math.max(1, Math.ceil((Number(dataMax) || 0) * 1.15))]} />
              <Tooltip cursor={{ fill: "var(--surface-hover)" }} content={<CompareTip />} />
              <Bar dataKey={b} name={bLabel} fill={`url(#b${id})`} radius={[6, 6, 2, 2]} maxBarSize={22} animationDuration={850} />
              <Bar dataKey={a} name={aLabel} fill={`url(#a${id})`} radius={[6, 6, 2, 2]} maxBarSize={22} animationDuration={1000} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="legend" style={{ justifyContent: "center", marginTop: "auto" }}>
        <span className="legend-item"><span className="swatch" style={{ background: CHART[0] }} />{aLabel}</span>
        <span className="legend-item"><span className="swatch" style={{ background: "#94a3b8" }} />{bLabel}</span>
      </div>
    </div>
  );
}
