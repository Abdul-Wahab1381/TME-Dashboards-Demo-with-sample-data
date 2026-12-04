"use client";

import { useMemo, useState } from "react";
import TableSearch, { TableSearchEmpty } from "@/components/ui/TableSearch";
import { decodeHtmlEntities } from "@/lib/format";

/* Ranked horizontal bars (label, bar, value) with built-in Top 10 | All (N) toggle, optional TableSearch, auto-proportioned vertical stretch, and HTML entity decoding. */
export default function BarList({
  rows,
  color = "var(--c1)",
  defaultLimit = 10,
  sortDesc = false,
  searchable = false,
  searchPlaceholder = "Search campus or category...",
}: {
  rows: { label: string; value: number; title?: string }[];
  color?: string;
  defaultLimit?: number;
  sortDesc?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");

  const safeRows = Array.isArray(rows) ? rows : [];

  const ordered = useMemo(() => {
    return sortDesc
      ? [...safeRows].sort(
          (a, b) => (Number(b?.value) || 0) - (Number(a?.value) || 0),
        )
      : safeRows;
  }, [safeRows, sortDesc]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ordered;
    return ordered.filter((r) => {
      const lbl = decodeHtmlEntities(r.label ?? "").toLowerCase();
      const ttl = decodeHtmlEntities(r.title ?? "").toLowerCase();
      const val = String(r.value ?? "").toLowerCase();
      return lbl.includes(q) || ttl.includes(q) || val.includes(q);
    });
  }, [ordered, query]);

  if (safeRows.length === 0) {
    return <div className="empty">No Data</div>;
  }

  const isSearching = query.trim().length > 0;
  const hasOverflow = filtered.length > defaultLimit;
  const visible =
    !isSearching && hasOverflow && !showAll
      ? filtered.slice(0, defaultLimit)
      : filtered;
  const max = Math.max(1, ...ordered.map((r) => Number(r?.value) || 0));
  const isSparse = visible.length <= 5;

  return (
    <div className="barlist-wrap">
      {searchable && (
        <TableSearch
          value={query}
          onChange={setQuery}
          placeholder={searchPlaceholder}
          totalCount={ordered.length}
          filteredCount={filtered.length}
        />
      )}

      {filtered.length === 0 ? (
        <TableSearchEmpty query={query} onClear={() => setQuery("")} />
      ) : (
        <>
          {hasOverflow && !isSearching && (
            <div className="top-all-bar">
              <span className="top-all-meta">
                Showing {visible.length} of {filtered.length}
              </span>
              <div className="top-all-toggle" role="group" aria-label="Row limit">
                <button
                  type="button"
                  className={`top-all-btn ${!showAll ? "active" : ""}`}
                  onClick={() => setShowAll(false)}
                >
                  Top {defaultLimit}
                </button>
                <button
                  type="button"
                  className={`top-all-btn ${showAll ? "active" : ""}`}
                  onClick={() => setShowAll(true)}
                >
                  All ({filtered.length})
                </button>
              </div>
            </div>
          )}
          <div
            className={[
              "barlist",
              isSparse ? "barlist-sparse" : "",
              (showAll || isSearching) && hasOverflow ? "barlist-scroll" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {visible.map((r, idx) => {
              const cleanLabel = decodeHtmlEntities(r.label);
              const cleanTitle = decodeHtmlEntities(r.title ?? r.label);
              return (
                <div
                  key={`${r.label}-${idx}`}
                  className="barlist-row"
                  title={cleanTitle}
                >
                  <span className="barlist-label">{cleanLabel}</span>
                  <span className="barlist-track">
                    <span
                      className="barlist-fill"
                      style={{
                        width: `${((Number(r.value) || 0) / max) * 100}%`,
                        background: color,
                        display: "block",
                      }}
                    />
                  </span>
                  <span className="barlist-val num">
                    {(Number(r.value) || 0).toLocaleString("en-US")}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
