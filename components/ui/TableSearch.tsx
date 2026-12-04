"use client";

import { Search, X } from "lucide-react";
import { fmt } from "@/lib/format";

export interface TableSearchProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  totalCount?: number;
  filteredCount?: number;
  ariaLabel?: string;
  className?: string;
}

/**
 * Reusable client-side table/list search bar styled to match app/globals.css
 * inputs and Day/Night themes. Includes a search icon, clear (×) button,
 * and subtle match counter ("Showing X of Y").
 */
export default function TableSearch({
  value,
  onChange,
  placeholder = "Search campus, name, or record...",
  totalCount,
  filteredCount,
  ariaLabel = "Search table records",
  className = "",
}: TableSearchProps) {
  const hasQuery = value.trim().length > 0;
  const showCounter =
    typeof totalCount === "number" &&
    typeof filteredCount === "number" &&
    totalCount > 0;

  return (
    <div
      className={["table-search-bar", className].filter(Boolean).join(" ")}
      role="search"
    >
      <div className="table-search-field">
        <Search size={15} className="table-search-icon" aria-hidden="true" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="table-search-input"
          autoComplete="off"
        />
        {hasQuery && (
          <button
            type="button"
            className="table-search-clear"
            onClick={() => onChange("")}
            aria-label="Clear search"
            title="Clear search"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {showCounter && (
        <span className="table-search-count num" aria-live="polite">
          Showing <b>{fmt(filteredCount)}</b> of <b>{fmt(totalCount)}</b>
        </span>
      )}
    </div>
  );
}

/**
 * Clean empty state rendered when a table/list search query returns 0 matching rows,
 * including a one-click "Clear search" action.
 */
export function TableSearchEmpty({
  query,
  onClear,
}: {
  query?: string;
  onClear: () => void;
}) {
  return (
    <div className="table-search-empty" role="status" aria-live="polite">
      <div className="table-search-empty-title">No matching records found</div>
      {query && query.trim() && (
        <div className="table-search-empty-sub">
          No rows matched &ldquo;<b>{query.trim()}</b>&rdquo;.
        </div>
      )}
      <button
        type="button"
        className="btn-ghost table-search-empty-btn"
        onClick={onClear}
      >
        Clear search
      </button>
    </div>
  );
}

