"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import Sidebar from "@/components/shell/Sidebar";
import ThemeToggle from "@/components/ui/ThemeToggle";

export default function DashboardErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[NSE BI Dashboard Route Error]", error);
  }, [error]);

  return (
    <div className="shell">
      <Sidebar active="" />
      <main className="main">
        <div className="topbar">
          <div className="crumbs">
            NSE BI Hub / <b>Connection Interrupted</b>
          </div>
          <div className="topbar-right">
            <span className="badge no-data">
              <span className="dot" /> Live Request Timed Out
            </span>
            <ThemeToggle />
          </div>
        </div>

        <div className="card" style={{ maxWidth: 560, margin: "40px auto", textAlign: "center", padding: "32px 26px" }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              margin: "0 auto 14px",
              display: "grid",
              placeItems: "center",
              background: "rgba(245, 158, 11, 0.14)",
              border: "1px solid rgba(245, 158, 11, 0.34)",
              color: "var(--warn)",
            }}
          >
            <AlertTriangle size={24} />
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>
            Unable to load this dashboard right now
          </h2>
          <p style={{ color: "var(--muted)", fontSize: 13.5, lineHeight: 1.55, marginBottom: 20 }}>
            The sample data request took too long or encountered a temporary network interruption. Please retry or return to the Central Hub.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="nx-btn pri" onClick={() => reset()}>
              <RotateCcw size={15} /> Retry Dashboard
            </button>
            <Link href="/" className="nx-btn">
              <Home size={15} /> Central Hub
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

