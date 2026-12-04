"use client";

import { animate, motion, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  Users,
  Backpack,
  Calculator,
  BadgePercent,
  Percent,
  Wallet,
  BookOpen,
  GraduationCap,
  Bell,
  ChartColumn,
} from "lucide-react";
import InfoTooltip from "@/components/ui/InfoTooltip";
import type {
  KpiComparison,
  KpiComparisonTone,
} from "@/lib/kpi-comparison";
import {
  resolveTooltipMeta,
  type TooltipMeta,
} from "@/lib/tooltip-registry";

export type { KpiComparison, KpiComparisonTone } from "@/lib/kpi-comparison";

// Icons are picked by name so server pages can use this card.
const ICONS = {
  users: Users,
  student: Backpack,
  calculator: Calculator,
  badge: BadgePercent,
  percent: Percent,
  wallet: Wallet,
  book: BookOpen,
  cap: GraduationCap,
  bell: Bell,
  chart: ChartColumn,
};
export type KpiIcon = keyof typeof ICONS;

export function KpiDeltaRow({ comparison }: { comparison?: KpiComparison }) {
  if (!comparison) return null;
  const dir = comparison.direction ?? "flat";
  const Icon =
    dir === "up" ? ArrowUpRight : dir === "down" ? ArrowDownRight : Minus;
  return (
    <div className="kpi-vs-row">
      <span className={`kpi-vs-badge ${comparison.tone} num`}>
        <Icon size={12} strokeWidth={2.4} style={{ flexShrink: 0 }} />
        <span>{comparison.badge}</span>
      </span>
      {comparison.sub && <span className="kpi-vs-sub">{comparison.sub}</span>}
    </div>
  );
}

type Props = {
  label: string;
  value: number;
  format?: "int" | "pct" | "dec1";
  hint?: string;
  icon: KpiIcon;
  variant?: "default" | "featured" | "gold";
  index?: number;
  progress?: number; // 0-100, shows a thin animated bar
  tooltip?: TooltipMeta;
  comparison?: KpiComparison;
};

function show(v: number, format: Props["format"]) {
  const n = typeof v === "number" && Number.isFinite(v) ? v : 0;
  if (format === "pct") return `${n.toFixed(1)}%`;
  if (format === "dec1") return n.toFixed(1);
  return Math.round(n).toLocaleString("en-US");
}

/* KPI card with a count-up number and mandatory calculation InfoTooltip. */
export default function KpiCard({
  label,
  value,
  format = "int",
  hint,
  icon,
  variant = "default",
  index = 0,
  progress,
  tooltip,
  comparison,
}: Props) {
  const Icon = ICONS[icon];
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const [display, setDisplay] = useState(0);

  const safeValue = typeof value === "number" && Number.isFinite(value) ? value : 0;

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, safeValue, {
      duration: 1.2,
      ease: "easeOut",
      onUpdate: setDisplay,
    });
    return () => controls.stop();
  }, [inView, safeValue]);

  const tipMeta = resolveTooltipMeta(label, hint, tooltip);
  const isDarkVariant = variant === "featured" || variant === "gold";

  return (
    <motion.div
      ref={ref}
      className={`kpi ${variant === "default" ? "" : variant}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.08 * index }}
    >
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: "auto" }}>
          <InfoTooltip
            title={label}
            whatItShows={tipMeta.whatItShows}
            howCalculated={tipMeta.howCalculated}
            variant={isDarkVariant ? "on-dark" : "default"}
          />
          <span className="kpi-icon">
            <Icon size={18} strokeWidth={2} />
          </span>
        </div>
      </div>
      <div
        className="kpi-value num"
        aria-label={`${label}: ${show(value, format)}`}
      >
        {show(display, format)}
      </div>
      <KpiDeltaRow comparison={comparison} />
      {hint && <div className="kpi-hint">{hint}</div>}
      {progress !== undefined && (
        <div className="kpi-bar" aria-hidden>
          <span style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
      )}
    </motion.div>
  );
}
