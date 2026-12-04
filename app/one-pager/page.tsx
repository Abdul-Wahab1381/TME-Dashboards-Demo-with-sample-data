import Sidebar from "@/components/shell/Sidebar";
import OnePagerDashboard from "@/components/one-pager/OnePagerDashboard";
import { getOnePagerDashboardData } from "@/lib/data/one-pager/service";
import type { DatePreset } from "@/lib/data/one-pager/types";
import { isMonthJustStarted } from "@/lib/forecast";
import { isValidIsoDate, pickValidOption } from "@/lib/url-filters";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const metadata = {
  title: "NSE Dashboards One-Pager · NSE BI",
};

const VALID_PRESETS: readonly DatePreset[] = [
  "mtd",
  "last7",
  "last30",
  "quarter",
  "ytd",
  "custom",
];

export default async function OnePagerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const validStart = isValidIsoDate(sp.startDate) ? sp.startDate.trim() : undefined;
  const validEnd = isValidIsoDate(sp.endDate) ? sp.endDate.trim() : undefined;
  // "This month to date" is 1-7 days in the first week of a month (1 Dec alone showed "At Risk"), so open on
  // the last 30 days then; "This month" is still one click away.
  const defaultPreset: DatePreset = isMonthJustStarted() ? "last30" : "mtd";
  let preset = pickValidOption(sp.preset, VALID_PRESETS) ?? defaultPreset;

  if (!sp.preset && (validStart || validEnd)) {
    preset = "custom";
  }
  if (preset === "custom" && !validStart && !validEnd) {
    preset = defaultPreset;
  }

  const includeToday = sp.includeToday === "false" ? false : true;

  const initialData = await getOnePagerDashboardData({
    preset,
    startDate: preset === "custom" ? validStart : undefined,
    endDate: preset === "custom" ? validEnd : undefined,
    includeToday,
  });

  return (
    <div className="shell">
      <Sidebar active="/one-pager" />
      <main className="main">
        <OnePagerDashboard
          initialData={initialData}
          initialPreset={preset}
          defaultPreset={defaultPreset}
        />
      </main>
    </div>
  );
}
