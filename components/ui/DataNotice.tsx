import { AlertTriangle, Info } from "lucide-react";
import type { DataNote } from "@/lib/unknown";

/*
  Small visible note for data-quality facts (stale data, rows with missing fields, how a KPI is defined).
  "warn" = something leaders must know before trusting a number; "info" = definition / scope.
  No hooks, so it works in both server and client components.
*/
export default function DataNotice({ tone = "info", children }: { tone?: "info" | "warn"; children: React.ReactNode }) {
  const Icon = tone === "warn" ? AlertTriangle : Info;
  return (
    <div className={`data-notice ${tone}`} role={tone === "warn" ? "alert" : "note"}>
      <Icon size={15} aria-hidden />
      <span>{children}</span>
    </div>
  );
}

/** Renders the plain-text notes a data service returns in `meta.notes`. */
export function DataNotes({ notes }: { notes?: DataNote[] }) {
  if (!notes?.length) return null;
  return (
    <>
      {notes.map((n, i) => (
        <DataNotice key={i} tone={n.tone}>{n.text}</DataNotice>
      ))}
    </>
  );
}
