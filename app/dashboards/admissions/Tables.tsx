"use client";

import DataTable from "@/components/ui/DataTable";
import { decodeHtmlEntities, fmt } from "@/lib/format";

type Row = { campus: string; brand: string; region: string; admissions: number; target: number; sos: number; tin: number; tout: number; strength: number; capacity: number };

const pill = (v: number) => {
  const cls = v >= 100 ? "pill good" : v >= 70 ? "pill warn" : "pill bad";
  return <span className={cls}>{v.toFixed(0)}%</span>;
};

export function CampusTable({ rows }: { rows: Row[] }) {
  const data = rows.map((r) => ({
    ...r,
    achieved: r.target ? (r.admissions / r.target) * 100 : -1,
    net: r.admissions + r.tin - r.sos - r.tout,
    fill: r.capacity ? (r.strength / r.capacity) * 100 : -1,
  }));
  return (
    <DataTable
      rows={data}
      pageSize={10}
      totalNote={`${data.length} campuses`}
      searchPlaceholder="Search campus, brand, or region..."
      columns={[
        { key: "campus", label: "Campus", render: (r) => <span><b>{decodeHtmlEntities(r.campus)}</b><br /><small style={{ color: "var(--muted)", fontSize: 12 }}>{r.brand && r.region && r.brand.trim().toLowerCase() !== r.region.trim().toLowerCase() ? `${decodeHtmlEntities(r.brand)} · ${decodeHtmlEntities(r.region)}` : decodeHtmlEntities(r.brand || r.region)}</small></span> },
        { key: "admissions", label: "Admissions", align: "r", render: (r) => fmt(r.admissions) },
        { key: "target", label: "Target", align: "r", render: (r) => (r.target ? fmt(r.target) : "–") },
        { key: "achieved", label: "Achieved", align: "r", render: (r) => (r.achieved >= 0 ? pill(r.achieved) : "–") },
        { key: "sos", label: "Left (SOS)", align: "r", render: (r) => fmt(r.sos) },
        { key: "net", label: "Net growth", align: "r", render: (r) => <b style={{ color: r.net >= 0 ? "var(--good)" : "var(--bad)" }}>{r.net >= 0 ? "+" : ""}{fmt(r.net)}</b> },
        { key: "strength", label: "Strength now", align: "r", render: (r) => fmt(r.strength) },
        { key: "fill", label: "Seats filled", align: "r", render: (r) => (r.fill >= 0 ? pill(r.fill) : "–") },
      ]}
    />
  );
}
