"use client";

import { Calendar } from "lucide-react";
import {
  computePresetDates,
  detectActiveDatePreset,
  type QuickDatePresetId,
} from "@/lib/date-presets";

export type { QuickDatePresetId } from "@/lib/date-presets";

export default function DatePresetBar({
  startDate,
  endDate,
  anchorDate,
  defaultRange,
  activePreset: controlledPreset,
  onSelectRange,
  onSelectPreset,
  showAllOption = true,
}: {
  startDate?: string;
  endDate?: string;
  anchorDate?: string | null;
  defaultRange?: { startDate: string; endDate: string };
  activePreset?: QuickDatePresetId;
  onSelectRange?: (range: {
    preset: QuickDatePresetId;
    startDate: string;
    endDate: string;
  }) => void;
  onSelectPreset?: (preset: QuickDatePresetId) => void;
  showAllOption?: boolean;
}) {
  const active =
    controlledPreset ??
    detectActiveDatePreset(startDate, endDate, anchorDate, defaultRange);

  const pills: { id: Exclude<QuickDatePresetId, "custom">; label: string; title: string }[] = [
    { id: "last7", label: "7D", title: "Last 7 Days" },
    { id: "last30", label: "30D", title: "Last 30 Days" },
    { id: "mtd", label: "MTD", title: "Month to Date" },
    { id: "ytd", label: "YTD", title: "Year to Date" },
  ];
  if (showAllOption) {
    pills.push({ id: "all", label: "All", title: "Full Default Window" });
  }

  function handlePresetClick(id: Exclude<QuickDatePresetId, "custom">) {
    if (onSelectPreset) {
      onSelectPreset(id);
      return;
    }
    if (onSelectRange) {
      const range = computePresetDates(id, anchorDate, defaultRange);
      onSelectRange({ preset: id, ...range });
    }
  }

  return (
    <div className="date-preset-group" role="group" aria-label="Quick date presets">
      <span className="date-preset-label">
        <Calendar size={13} /> Quick Range:
      </span>
      <div className="date-preset-pills">
        {pills.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.title}
            className={`date-preset-pill ${active === p.id ? "active" : ""}`}
            onClick={() => handlePresetClick(p.id)}
          >
            {p.label}
          </button>
        ))}
        {active === "custom" && (
          <span className="date-preset-pill active custom-tag" title="Custom Date Range">
            Custom
          </span>
        )}
      </div>
    </div>
  );
}

