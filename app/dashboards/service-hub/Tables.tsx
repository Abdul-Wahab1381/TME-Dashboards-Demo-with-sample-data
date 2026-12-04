"use client";

import DataTable from "@/components/ui/DataTable";
import { decodeHtmlEntities } from "@/lib/format";

type Row = { id: number; campus: string; dept: string; cat: string; status: string; created: string; age: number };

export function OldestTable({ rows }: { rows: Row[] }) {
  return (
    <DataTable
      rows={rows}
      pageSize={8}
      searchPlaceholder="Search ticket #, campus, category, or status..."
      columns={[
        { key: "id", label: "Req #" },
        { key: "campus", label: "Campus" },
        { key: "cat", label: "Category", render: (r) => <span title={decodeHtmlEntities(r.dept)}>{decodeHtmlEntities(r.cat)}</span> },
        { key: "status", label: "Status" },
        { key: "age", label: "Days open", align: "r", render: (r) => <span className={r.age > 90 ? "pill bad" : r.age > 30 ? "pill warn" : "pill good"}>{r.age}</span> },
      ]}
    />
  );
}
