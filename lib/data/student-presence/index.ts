import "server-only";
import { cached, n, opt, s } from "@/lib/data-utils";
import { samplePresenceOptions, samplePresenceView } from "@/lib/sample/ops";

/*
  Student Presence & Inactivity Monitor — sample data (lib/sample/ops.ts).
  Looker rules kept:
   - Present = present / early-departure / late-arrival ; Absent = external-exam / absent / prep-leave / leave
   - "Yesterday" = last school day (on Monday -> 3 days back, same as Looker), Asia/Karachi
   - Current inactivity streak: consecutive not-present days (same present definition as the daily rate) ending on the student's latest day,
     3+ days, ended within the last 30 days, grouped in buckets (3, 5, 7, 10, 15, 20, 30, 30+ days)
  Student names are NOT sent to the browser.
*/

export type PresenceFilters = { branch?: string; cls?: string };

const BUCKETS = ["3 days", "5 days", "7 days", "10 days", "15 days", "20 days", "30 days", "More Than 30 days"];

const loadOptions = cached("presence-options", async () => {
  const { o, last, str } = samplePresenceOptions();
  return {
    branch: [...new Set(o.map((r) => s(r.b)))].sort(),
    cls: [...new Set(o.map((r) => s(r.c)))].sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
    dataTill: s(last[0]?.d, ""),
    enrolled: n(str[0]?.c),
  };
});

const loadView = cached("presence-view-3", async (branch: string | null, cls: string | null) => {
  const { yday, ydayBranch, trend, buckets, streakBranch, streakClass, weekAgo } = samplePresenceView(branch, cls);
  return { yday: yday[0] ?? {}, ydayBranch, trend, buckets, streakBranch, streakClass, weekAgo: weekAgo[0] ?? {} };
});

export async function getPresenceView(f: PresenceFilters) {
  const options = await loadOptions();
  if (!options) return null;
  const raw = await loadView(opt(f.branch), opt(f.cls));
  if (!raw) return null;
  const y = raw.yday;
  const buckets = BUCKETS.map((name) => ({ name: name.replace("More Than 30 days", "30+ days"), value: n(raw.buckets.find((r) => r.name === name)?.value) }));
  return {
    meta: { dataTill: options.dataTill, day: s(y.d, "") },
    options,
    totals: {
      students: n(y.students), present: n(y.present), absent: n(y.absent),
      inactive: buckets.reduce((a, b) => a + b.value, 0),
      longInactive: buckets.slice(4).reduce((a, b) => a + b.value, 0), // 11+ days
    },
    inactiveWeekAgo: n(raw.weekAgo.inactive),
    ydayBranch: raw.ydayBranch.map((r) => ({ name: s(r.name), rate: n(r.rate), absent: n(r.absent) })),
    trend: raw.trend.map((r) => ({ day: s(r.d).slice(5).replace("-", "/"), rate: n(r.rate) })),
    buckets,
    streakBranch: raw.streakBranch.map((r) => ({ name: s(r.name), value: n(r.value), long: n(r.long_) })),
    streakClass: raw.streakClass.map((r) => ({ name: s(r.name), value: n(r.value) })),
  };
}
