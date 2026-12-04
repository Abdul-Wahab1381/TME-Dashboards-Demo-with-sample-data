import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { sampleUsageOptions, sampleUsageView } from "@/lib/sample/ops";

/*
  NSE Business Intelligence – Data Driven Decisions — live from sample data.
  Looker data source: Dashboard_Security_and_Access_Management.looker_access_emails (who can open each dashboard).
  We add looker_usage_events (who actually opened them) to show adoption.
  Emails are NEVER sent to the browser: only counts.
*/

export type UsageFilters = { dashboard?: string; days?: string };

const loadOptions = cached("usage-options", async () => {
  const { d, up } = sampleUsageOptions();
  return { dashboard: d.map((r) => s(r.d)), days: ["7", "30", "90", "180"], dataTill: s(up[0]?.d, "") };
});

const loadView = cached("usage-view-2", async (dashboard: string | null, days: number) => {
  const { acc, roles, perDash, ev, weekly, topDash, events, never, prev } = sampleUsageView(dashboard, days);
  return { acc: acc[0] ?? {}, roles, perDash, ev: ev[0] ?? {}, weekly, topDash, events, never: never[0] ?? {}, prev: prev[0] ?? {} };
});

export async function getUsageView(f: UsageFilters) {
  const options = await loadOptions();
  if (!options) return null;
  const days = options.days.includes(f.days ?? "") ? Number(f.days) : 30;
  const raw = await loadView(opt(f.dashboard), days);
  if (!raw) return null;
  const a = raw.acc;
  const e = raw.ev;
  return {
    meta: { dataTill: options.dataTill, days },
    options,
    totals: {
      dashboards: n(a.dashboards), users: n(a.users), grants: n(a.grants), domains: n(a.domains),
      views: n(e.views), viewers: n(e.viewers), downloads: n(e.downloads), edits: n(e.edits), accessChanges: n(e.accessChanges), never: n(raw.never.never),
    },
    /** Same length of time just before; null when the usage log does not go back that far. */
    prev: n(raw.prev.is_full) === 1
      ? { views: n(raw.prev.views), viewers: n(raw.prev.viewers), downloads: n(raw.prev.downloads), edits: n(raw.prev.edits), active: n(raw.prev.active) }
      : null,
    roles: raw.roles.map((r) => ({ name: s(r.name), value: n(r.value) })),
    perDash: raw.perDash.map((r) => ({ name: s(r.name), users: n(r.users), active: n(r.active) })),
    weekly: raw.weekly.map((r) => ({ week: s(r.wk).slice(5).replace("-", "/"), views: n(r.views), viewers: n(r.viewers) })),
    topDash: raw.topDash.map((r) => ({ name: s(r.name), value: n(r.value) })),
    events: raw.events.map((r) => ({ name: s(r.name), value: n(r.value) })),
  };
}
