"use client";

import { isValidElement, useMemo, useState, type ReactNode } from "react";
import TableSearch, { TableSearchEmpty } from "@/components/ui/TableSearch";
import { decodeHtmlEntities, fmt } from "@/lib/format";

export type Column<T> = {
  key: keyof T & string;
  label: string;
  align?: "r";
  render?: (row: T) => React.ReactNode;
};

function extractNodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join(" ");
  if (isValidElement<{ children?: ReactNode; title?: string }>(node)) {
    const titlePart = node.props.title ? `${node.props.title} ` : "";
    return `${titlePart}${extractNodeText(node.props.children)}`;
  }
  return "";
}

/* Simple paged table with built-in instant client-side search across all visible columns. */
export default function DataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  pageSize = 10,
  totalNote,
  searchable = true,
  searchPlaceholder = "Search campus, name, or record...",
}: {
  columns: Column<T>[];
  rows: T[];
  pageSize?: number;
  totalNote?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      for (const col of columns) {
        const rawVal = decodeHtmlEntities(String(row[col.key] ?? "")).toLowerCase();
        if (rawVal.includes(q)) return true;
        if (col.render) {
          const renderedText = decodeHtmlEntities(
            extractNodeText(col.render(row)),
          ).toLowerCase();
          if (renderedText.includes(q)) return true;
        }
      }
      // Also check any additional string/number fields on the row object
      for (const val of Object.values(row)) {
        if (
          (typeof val === "string" || typeof val === "number") &&
          decodeHtmlEntities(String(val)).toLowerCase().includes(q)
        ) {
          return true;
        }
      }
      return false;
    });
  }, [rows, columns, query]);

  if (!rows.length) {
    return <div className="empty">No records for these filters.</div>;
  }

  const pages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const view = filteredRows.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize,
  );
  const isWide = columns.length >= 4;

  function handleSearchChange(next: string) {
    setQuery(next);
    setPage(0);
  }

  return (
    <>
      {searchable && (
        <TableSearch
          value={query}
          onChange={handleSearchChange}
          placeholder={searchPlaceholder}
          totalCount={rows.length}
          filteredCount={filteredRows.length}
        />
      )}

      {filteredRows.length === 0 ? (
        <TableSearchEmpty query={query} onClear={() => handleSearchChange("")} />
      ) : (
        <>
          <div
            className={
              isWide ? "table-wrap wide-table mobile-cards" : "table-wrap"
            }
          >
            <table className="table">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} className={c.align}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {view.map((row, i) => (
                  <tr key={i}>
                    {columns.map((c, ci) => {
                      const cls =
                        [c.align, isWide && ci === 0 ? "mobile-primary" : ""]
                          .filter(Boolean)
                          .join(" ") || undefined;
                      return (
                        <td key={c.key} className={cls} data-label={c.label}>
                          {c.render
                            ? c.render(row)
                            : decodeHtmlEntities(String(row[c.key] ?? ""))}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            {totalNote && (
              <span style={{ marginRight: "auto" }}>
                {query.trim()
                  ? `Showing ${fmt(filteredRows.length)} of ${fmt(rows.length)} matching records`
                  : totalNote}
              </span>
            )}
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={safePage === 0}
            >
              Prev
            </button>
            <span>
              Page {safePage + 1} of {pages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
              disabled={safePage >= pages - 1}
            >
              Next
            </button>
          </div>
        </>
      )}
    </>
  );
}
