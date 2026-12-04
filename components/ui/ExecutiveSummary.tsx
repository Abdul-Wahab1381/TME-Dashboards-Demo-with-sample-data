"use client";

import { AlertTriangle, CheckCircle2, FileText, TrendingUp } from "lucide-react";
import InfoTooltip from "@/components/ui/InfoTooltip";
import { resolveTooltipMeta } from "@/lib/tooltip-registry";

export type BulletTone = "green" | "red" | "blue" | "amber";

export interface ExecutiveBullet {
  tone: BulletTone;
  badge?: string;
  text: React.ReactNode;
}

export interface ThreeColExecutiveSummaryProps {
  title?: string;
  subtitle?: string;
  whatHappened: ExecutiveBullet[];
  whereThingsStand: ExecutiveBullet[];
  needsAttention: ExecutiveBullet[];
  tooltip?: {
    whatItShows: string;
    howCalculated: string;
  };
}

export function ExecutiveSummaryThreeCol({
  title = "Executive Management Summary — 2-Minute Read",
  subtitle = "Live synthesis across period performance, current network standing, and priority action areas",
  whatHappened,
  whereThingsStand,
  needsAttention,
  tooltip,
}: ThreeColExecutiveSummaryProps) {
  const tipMeta = resolveTooltipMeta(title, subtitle, tooltip);
  return (
    <section
      className="exec-summary-card"
      aria-label="Executive Management Summary"
    >
      <div className="exec-summary-header">
        <div className="exec-summary-title-wrap">
          <span className="exec-summary-badge">
            <FileText size={14} /> 2-MIN EXECUTIVE BRIEF
          </span>
          <div>
            <h2 className="exec-summary-title">{title}</h2>
            <p className="exec-summary-sub">{subtitle}</p>
          </div>
        </div>
        <InfoTooltip
          title={title}
          whatItShows={tipMeta.whatItShows}
          howCalculated={tipMeta.howCalculated}
        />
      </div>

      <div className="exec-summary-grid-3">
        {/* Column 1: WHAT HAPPENED */}
        <div className="exec-col">
          <div className="exec-col-head green">
            <TrendingUp size={15} />
            <span>WHAT HAPPENED</span>
            <small>Period Performance</small>
          </div>
          {whatHappened.length === 0 ? (
            <p className="exec-empty">
              No live records returned for this metric in the selected period.
            </p>
          ) : (
            <ul className="exec-list">
              {whatHappened.map((b, i) => (
                <li key={i} className={`exec-item ${b.tone}`}>
                  <span className={`exec-dot ${b.tone}`} />
                  <div className="exec-text">
                    {b.badge && (
                      <span className={`exec-pill ${b.tone}`}>{b.badge}</span>
                    )}
                    <div>{b.text}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Column 2: WHERE THINGS STAND */}
        <div className="exec-col">
          <div className="exec-col-head blue">
            <CheckCircle2 size={15} />
            <span>WHERE THINGS STAND</span>
            <small>Current Live Snapshot</small>
          </div>
          {whereThingsStand.length === 0 ? (
            <p className="exec-empty">
              No live records returned for this metric in the selected period.
            </p>
          ) : (
            <ul className="exec-list">
              {whereThingsStand.map((b, i) => (
                <li key={i} className={`exec-item ${b.tone}`}>
                  <span className={`exec-dot ${b.tone}`} />
                  <div className="exec-text">
                    {b.badge && (
                      <span className={`exec-pill ${b.tone}`}>{b.badge}</span>
                    )}
                    <div>{b.text}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Column 3: NEEDS ATTENTION & NEXT STEPS */}
        <div className="exec-col">
          <div className="exec-col-head amber">
            <AlertTriangle size={15} />
            <span>NEEDS ATTENTION & NEXT STEPS</span>
            <small>Targets & Watchlist</small>
          </div>
          {needsAttention.length === 0 ? (
            <p className="exec-empty">
              No live records returned for this metric in the selected period.
            </p>
          ) : (
            <ul className="exec-list">
              {needsAttention.map((b, i) => (
                <li key={i} className={`exec-item ${b.tone}`}>
                  <span className={`exec-dot ${b.tone}`} />
                  <div className="exec-text">
                    {b.badge && (
                      <span className={`exec-pill ${b.tone}`}>{b.badge}</span>
                    )}
                    <div>{b.text}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export interface ExecutiveBriefProps {
  title?: string;
  subtitle?: string;
  items?: ExecutiveBullet[];
  bullets?: ExecutiveBullet[];
  tooltip?: {
    whatItShows: string;
    howCalculated: string;
  };
}

export function ExecutiveBrief({
  title = "Executive Summary — 2-Minute Management Brief",
  subtitle = "Color-coded live synthesis of key wins, current standing, and priority watchlist items",
  items,
  bullets,
  tooltip,
}: ExecutiveBriefProps) {
  const list = items ?? bullets ?? [];
  const tipMeta = resolveTooltipMeta(title, subtitle, tooltip);
  return (
    <section className="exec-summary-card compact" aria-label={title}>
      <div className="exec-summary-header">
        <div className="exec-summary-title-wrap">
          <span className="exec-summary-badge">
            <FileText size={13} /> EXECUTIVE BRIEF
          </span>
          <div>
            <h2 className="exec-summary-title">{title}</h2>
            <p className="exec-summary-sub">{subtitle}</p>
          </div>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
          <div className="exec-legend">
            <span>
              <i className="exec-dot green" /> Highlights
            </span>
            <span>
              <i className="exec-dot blue" /> Key Standing
            </span>
            <span>
              <i className="exec-dot amber" /> Watchlist
            </span>
          </div>
          <InfoTooltip
            title={title}
            whatItShows={tipMeta.whatItShows}
            howCalculated={tipMeta.howCalculated}
          />
        </div>
      </div>

      {list.length === 0 ? (
        <p className="exec-empty">
          No live records returned for the selected criteria.
        </p>
      ) : (
        <ul className="exec-brief-grid">
          {list.map((b, i) => (
            <li key={i} className={`exec-item ${b.tone}`}>
              <span className={`exec-dot ${b.tone}`} />
              <div className="exec-text">
                {b.badge && (
                  <span className={`exec-pill ${b.tone}`}>{b.badge}</span>
                )}
                <div>{b.text}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

