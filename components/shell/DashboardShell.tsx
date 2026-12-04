import { Clock, Sparkles } from "lucide-react";
import Sidebar from "@/components/shell/Sidebar";
import DataStatusBadge, { NoDataState } from "@/components/ui/DataStatusBadge";
import ThemeToggle from "@/components/ui/ThemeToggle";

/*
  Shared frame for sample data dashboards: sidebar + top bar + theme toggle + footer.
  If sample data is not reachable or returns null, shows a clean design-1 No Data state instead of broken charts.
*/
export default function DashboardShell({
  active, area, name, dataTill, live, hasData, children,
}: { active: string; area: string; name: string; dataTill?: string; live: boolean; hasData?: boolean; children: React.ReactNode }) {
  const showLiveBadge = live && (hasData ?? true);
  return (
    <div className="shell">
      <Sidebar active={active} />
      <main className="main">
        <div className="topbar">
          <div className="crumbs">{area} / <b>{name}</b></div>
          <div className="topbar-right">
            <DataStatusBadge hasData={showLiveBadge} />
            <span className="badge">
              <Clock size={13} /> {live && dataTill ? `Data updated till ${dataTill} · Refreshes twice a day` : "Refreshes twice a day"}
            </span>
            <ThemeToggle />
          </div>
        </div>

        {live ? children : (
          <div style={{ marginTop: 20 }}>
            <NoDataState
              message="No Data Available"
              subtext="sample data data is currently unavailable or returned 0 records for this dashboard."
            />
          </div>
        )}

        <p className="footnote"><Sparkles size={12} style={{ verticalAlign: "-1px" }} /> NSE Business Intelligence · live from sample data · cached 12 hours</p>
      </main>
    </div>
  );
}

/* Short date like "24 Nov 2026" from "2026-11-24..." */
export function shortDate(iso?: string | null) {
  if (!iso) return undefined;
  const d = new Date(String(iso).slice(0, 10) + "T00:00:00Z");
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}
