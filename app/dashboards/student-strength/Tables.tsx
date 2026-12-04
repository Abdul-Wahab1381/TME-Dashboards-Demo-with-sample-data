"use client";

import DataTable from "@/components/ui/DataTable";
import { decodeHtmlEntities, fmt } from "@/lib/format";

type Row = { campus: string; brand: string; region: string; strength: number; before: number; capacity: number };

/* Seats filled: above 100% is over capacity (red), 85-100% nearly full (amber). */
const pill = (v: number) => <span className={v > 100 ? "pill bad" : v >= 85 ? "pill warn" : "pill good"}>{v.toFixed(0)}%</span>;

export function StrengthTable({ rows, showSeats }: { rows: Row[]; showSeats: boolean }) {
  const data = rows.map((r) => ({ ...r, change: r.strength - r.before, fill: showSeats && r.capacity ? (r.strength / r.capacity) * 100 : -1 }));
  return (
    <DataTable
      rows={data}
      pageSize={10}
      totalNote={`${data.length} campuses`}
      searchPlaceholder="Search campus, brand, or region..."
      columns={[
        { key: "campus", label: "Campus", render: (r) => <span><b>{decodeHtmlEntities(r.campus)}</b><br /><small style={{ color: "var(--muted)", fontSize: 12 }}>{r.brand} · {r.region}</small></span> },
        { key: "strength", label: "Students now", align: "r", render: (r) => fmt(r.strength) },
        { key: "before", label: "30 days ago", align: "r", render: (r) => fmt(r.before) },
        { key: "change", label: "Change", align: "r", render: (r) => <b style={{ color: r.change >= 0 ? "var(--good)" : "var(--bad)" }}>{r.change >= 0 ? "+" : ""}{fmt(r.change)}</b> },
        { key: "capacity", label: "Capacity", align: "r", render: (r) => (showSeats && r.capacity ? fmt(r.capacity) : "–") },
        { key: "fill", label: "Seats filled", align: "r", render: (r) => (r.fill >= 0 ? pill(r.fill) : "–") },
      ]}
    />
  );
}
