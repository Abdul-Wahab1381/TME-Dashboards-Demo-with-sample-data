import "server-only";

/*
  Shared helpers for every dashboard's data module.
  - `cached` memoises a loader in memory for 12 hours (the original app used the same refresh window).
  - The sample loaders are deterministic, so a cache miss just rebuilds the same numbers.
*/

export const TWELVE_HOURS = 43200; // seconds

type Entry = { expiresAt: number; value: unknown };
const g = globalThis as unknown as { __sampleCache?: Map<string, Entry>; __sampleInflight?: Map<string, Promise<unknown>> };
const mem = (g.__sampleCache ??= new Map<string, Entry>());
const inflight = (g.__sampleInflight ??= new Map<string, Promise<unknown>>());
const MAX_ENTRIES = 200;

export function cached<A extends unknown[], R>(
  key: string,
  fn: (...args: A) => Promise<R> | R,
  // kept so call sites stay unchanged; sample data is small, so nothing is compressed
  _opts: { compress?: boolean } = {},
) {
  return async (...args: A): Promise<R | null> => {
    const memKey = `${key}::${JSON.stringify(args)}`;
    const hit = mem.get(memKey);
    if (hit && hit.expiresAt > Date.now()) return hit.value as R;
    const running = inflight.get(memKey);
    if (running) return (await running) as R | null;
    const run = (async (): Promise<R | null> => {
      try {
        const value = await fn(...args);
        mem.delete(memKey);
        mem.set(memKey, { expiresAt: Date.now() + TWELVE_HOURS * 1000, value });
        while (mem.size > MAX_ENTRIES) {
          const oldest = mem.keys().next().value;
          if (oldest === undefined) break;
          mem.delete(oldest);
        }
        return value;
      } catch (e) {
        console.error(`[data] ${key} failed:`, (e as Error).message);
        return null;
      } finally {
        inflight.delete(memKey);
      }
    })();
    inflight.set(memKey, run);
    return run;
  };
}

/* Small helpers used by every dashboard. */
export const n = (v: unknown) => Number(v ?? 0) || 0;
export const s = (v: unknown, fallback = "Unknown") => (v === null || v === undefined || String(v).trim() === "" ? fallback : String(v));
export const opt = (v?: string) => (v && v.trim() ? v : null);
