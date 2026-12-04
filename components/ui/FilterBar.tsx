"use client";

import SearchSelect from "@/components/ui/SearchSelect";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Filter, Loader2, RotateCcw } from "lucide-react";

export type FilterDef = {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  quickPresets?: { label: string; value: string; title?: string }[];
  defaultValue?: string;
  allOptionValue?: string;
  allLabel?: string;
};

const DEPENDENT_KEYS: Record<string, string[]> = {
  region: ["campus", "branch"],
  province: ["campus", "branch"],
  brand: ["campus", "branch"],
};

/* One row of filters above the charts. Updates local UI state in <1ms while streaming cached server results. */
export default function FilterBar({ filters }: { filters: FilterDef[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  const paramStr = params.toString();
  const defaultsKey = filters
    .map((f) => `${f.key}=${f.defaultValue ?? ""}`)
    .join("&");

  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const [optimistic, setOptimistic] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    filters.forEach((f) => {
      init[f.key] = params.get(f.key) ?? f.defaultValue ?? "";
    });
    return init;
  });

  useEffect(() => {
    const sp = new URLSearchParams(paramStr);
    const nextState: Record<string, string> = {};
    filtersRef.current.forEach((f) => {
      nextState[f.key] = sp.get(f.key) ?? f.defaultValue ?? "";
    });
    setOptimistic(nextState);
  }, [paramStr, defaultsKey]);

  function update(key: string, value: string) {
    const f = filters.find((item) => item.key === key);
    const defVal = f?.defaultValue ?? "";
    const optimisticVal =
      value === "" && f?.allOptionValue === undefined && defVal !== ""
        ? defVal
        : value;
    const deps = DEPENDENT_KEYS[key] ?? [];

    setOptimistic((prev) => {
      const updated = { ...prev, [key]: optimisticVal };
      for (const dep of deps) {
        const depFilter = filters.find((item) => item.key === dep);
        if (depFilter) {
          updated[dep] = depFilter.defaultValue ?? "";
        }
      }
      return updated;
    });

    const next = new URLSearchParams(paramStr);
    if (value && value !== defVal) next.set(key, value);
    else next.delete(key);
    for (const dep of deps) {
      if (filters.some((item) => item.key === dep)) {
        next.delete(dep);
      }
    }
    const qs = next.toString();
    start(() =>
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }),
    );
  }

  function reset() {
    const cleared: Record<string, string> = {};
    filters.forEach((f) => {
      cleared[f.key] = f.defaultValue ?? "";
    });
    setOptimistic(cleared);
    start(() => router.replace(pathname, { scroll: false }));
  }

  const anyActive = filters.some((f) => {
    const defVal = f.defaultValue ?? "";
    const curVal = optimistic[f.key] ?? defVal;
    return curVal !== defVal || Boolean(params.get(f.key));
  });
  const presetFilters = filters.filter(
    (f) => Array.isArray(f.quickPresets) && f.quickPresets.length > 0,
  );

  return (
    <div className="filters" role="search" aria-busy={pending}>
      {pending && (
        <div
          className="nx-route-progress"
          role="progressbar"
          aria-label="Updating dashboard filters"
        />
      )}
      <span className="filters-label">
        <Filter size={16} /> Filters
      </span>
      {filters.map((f) => {
        const allVal = f.allOptionValue ?? "";
        return (
          <SearchSelect
            key={f.key}
            className="select"
            aria-label={f.label}
            value={optimistic[f.key] ?? f.defaultValue ?? ""}
            clearValue={f.allOptionValue ?? (f.defaultValue ? f.defaultValue : "")}
            onChange={(e) => update(f.key, e.target.value)}
          >
            <option value={allVal}>{f.allLabel ?? `All ${f.label}`}</option>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SearchSelect>
        );
      })}
      {presetFilters.map((pf) => (
        <div
          key={`preset-${pf.key}`}
          className="date-preset-group"
          role="group"
          aria-label={`Quick ${pf.label} presets`}
        >
          <div className="date-preset-pills">
            {pf.quickPresets!.map((p) => {
              const isActive =
                (optimistic[pf.key] ?? pf.defaultValue ?? "") === p.value;
              return (
                <button
                  key={`${pf.key}-${p.label}`}
                  type="button"
                  title={p.title ?? p.label}
                  className={`date-preset-pill ${isActive ? "active" : ""}`}
                  onClick={() => update(pf.key, p.value)}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {anyActive && (
        <button type="button" className="btn-ghost" onClick={reset}>
          <RotateCcw size={14} /> Reset
        </button>
      )}
      {pending && (
        <span className="filter-sync-pill" role="status" aria-live="polite">
          <Loader2 size={13} className="nx-spin" /> Updating…
        </span>
      )}
    </div>
  );
}
