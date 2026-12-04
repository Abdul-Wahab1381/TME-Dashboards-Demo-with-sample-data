import React from "react";

export interface DataStatusBadgeProps {
  /** True when the live query returned >= 1 matching record; false when 0 rows or empty. */
  hasData: boolean;
  /** Optional backwards-compatible project identifier (hidden in user-facing UI). */
  projectId?: string;
}

/**
 * Standardized 2-state data status pill shared across all NSE BI Hub dashboards (17 dashboards).
 * - hasData === true  -> "● Sample Data" (green indicator)
 * - hasData === false -> "● No Data" (amber/neutral indicator)
 */
export default function DataStatusBadge({
  hasData,
}: DataStatusBadgeProps) {
  if (hasData) {
    return (
      <span className="badge green" role="status">
        <span className="dot pulse" /> Sample Data
      </span>
    );
  }

  return (
    <span className="badge no-data" role="status">
      <span className="dot" /> No Data
    </span>
  );
}

export function NoDataState({
  message = "No data available",
  subtext = "No live records match the selected filters or time window in sample data.",
  height = 220,
}: {
  message?: string;
  subtext?: string;
  height?: number;
}) {
  return (
    <div
      className="no-data-box"
      style={{ minHeight: height }}
      role="status"
      aria-live="polite"
    >
      <div className="no-data-box-inner">
        <span className="no-data-dot" aria-hidden="true" />
        <b>{message}</b>
        {subtext ? <p>{subtext}</p> : null}
      </div>
    </div>
  );
}
