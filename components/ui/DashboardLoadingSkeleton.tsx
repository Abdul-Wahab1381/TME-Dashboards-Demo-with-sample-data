import Sidebar from "@/components/shell/Sidebar";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { Loader2 } from "lucide-react";

export default function DashboardLoadingSkeleton() {
  return (
    <div className="shell" aria-busy="true" aria-live="polite">
      <div className="nx-route-progress" role="progressbar" aria-label="Loading sample data dashboard" />
      <Sidebar active="" />
      <main className="main">
        <div className="topbar">
          <div className="crumbs">
            <span className="skel-shimmer" style={{ width: 210, height: 18, display: "inline-block" }} />
          </div>
          <div className="topbar-right">
            <span className="badge gold">
              <Loader2 size={13} className="nx-spin" /> Loading sample data…
            </span>
            <ThemeToggle />
          </div>
        </div>

        {/* Hero skeleton */}
        <section className="hero" style={{ minHeight: 200 }}>
          <div style={{ display: "grid", gap: 12 }}>
            <div className="skel-shimmer" style={{ width: 150, height: 14 }} />
            <div className="skel-shimmer" style={{ width: "68%", height: 32 }} />
            <div className="skel-shimmer" style={{ width: "86%", height: 16 }} />
            <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
              <div className="skel-shimmer" style={{ width: 120, height: 28, borderRadius: 999 }} />
              <div className="skel-shimmer" style={{ width: 140, height: 28, borderRadius: 999 }} />
              <div className="skel-shimmer" style={{ width: 115, height: 28, borderRadius: 999 }} />
            </div>
          </div>
          <div className="skel-shimmer" style={{ width: "100%", height: 168, borderRadius: 18 }} />
        </section>

        {/* Filter bar skeleton */}
        <div className="filters">
          <div className="skel-shimmer" style={{ width: 90, height: 32 }} />
          <div className="skel-shimmer" style={{ width: 155, height: 36 }} />
          <div className="skel-shimmer" style={{ width: 155, height: 36 }} />
          <div className="skel-shimmer" style={{ width: 155, height: 36 }} />
        </div>

        {/* KPI cards skeleton */}
        <div className="kpi-grid kpi-4">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="kpi" style={{ minHeight: 116 }}>
              <div className="kpi-top">
                <div className="skel-shimmer" style={{ width: 36, height: 36, borderRadius: 12 }} />
                <div className="skel-shimmer" style={{ width: 24, height: 24, borderRadius: 8 }} />
              </div>
              <div className="skel-shimmer" style={{ width: "58%", height: 13, marginBottom: 8 }} />
              <div className="skel-shimmer" style={{ width: "44%", height: 26 }} />
            </div>
          ))}
        </div>

        {/* Chart cards skeleton */}
        <div className="grid-2" style={{ marginTop: 18 }}>
          <div className="card" style={{ minHeight: 280 }}>
            <div className="skel-shimmer" style={{ width: 190, height: 18, marginBottom: 8 }} />
            <div className="skel-shimmer" style={{ width: 130, height: 13, marginBottom: 18 }} />
            <div className="skel-shimmer" style={{ width: "100%", height: 200, borderRadius: 14 }} />
          </div>
          <div className="card" style={{ minHeight: 280 }}>
            <div className="skel-shimmer" style={{ width: 170, height: 18, marginBottom: 8 }} />
            <div className="skel-shimmer" style={{ width: 120, height: 13, marginBottom: 18 }} />
            <div className="skel-shimmer" style={{ width: "100%", height: 200, borderRadius: 14 }} />
          </div>
        </div>
      </main>
    </div>
  );
}

