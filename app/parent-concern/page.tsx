import Sidebar from "@/components/shell/Sidebar";
import ParentConcernDashboard from "@/components/parent-concern/ParentConcernDashboard";
import { computePresetDates, type QuickDatePresetId } from "@/lib/date-presets";
import { getParentConcernDashboardData } from "@/lib/data/parent-concern/service";
import type { ParentConcernFilterParams } from "@/lib/data/parent-concern/types";
import { pickValidOption, resolveInitialDateRange } from "@/lib/url-filters";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Parent Concern Dashboard Analysis · NSE BI",
};

export default async function ParentConcernPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const fullData = await getParentConcernDashboardData({});
  const fullRange = fullData.meta.dateRange;
  const opts = fullData.filterOptions;

  const dimensionFilters: Omit<ParentConcernFilterParams, "startDate" | "endDate"> = {
    regionCode: pickValidOption(sp.regionCode, opts.regionCodes),
    clusterName: pickValidOption(sp.clusterName, opts.clusters),
    provinceName: pickValidOption(sp.provinceName, opts.provinces),
    campusCityName: pickValidOption(sp.campusCityName, opts.cities),
    campusName: pickValidOption(sp.campusName, opts.campuses),
    feedbackName: pickValidOption(sp.feedbackName, opts.feedbackTypes),
    riskStatus: pickValidOption(sp.riskStatus, opts.riskStatuses),
  };

  // Determine sensible default window (latest active 30D -> MTD -> YTD -> All) that has > 0 feedback records
  let defaultRange = computePresetDates("last30", fullRange.endDate, fullRange);
  const candidatePresets: Exclude<QuickDatePresetId, "custom">[] = [
    "last30",
    "mtd",
    "ytd",
    "all",
  ];
  for (const preset of candidatePresets) {
    const candidateRange = computePresetDates(preset, fullRange.endDate, fullRange);
    const candidateData = await getParentConcernDashboardData(candidateRange);
    if (candidateData.kpi.totalFeedback > 0) {
      defaultRange = candidateRange;
      break;
    }
  }

  const resolvedDate = resolveInitialDateRange({
    spStart: sp.startDate,
    spEnd: sp.endDate,
    spPreset: sp.preset,
    fullRange,
    defaultPreset: "last30",
  });

  const activeStartDate = resolvedDate.hasExplicitUrlDate
    ? resolvedDate.startDate
    : defaultRange.startDate;
  const activeEndDate = resolvedDate.hasExplicitUrlDate
    ? resolvedDate.endDate
    : defaultRange.endDate;

  const initialFilters: ParentConcernFilterParams = {
    ...dimensionFilters,
    startDate: activeStartDate,
    endDate: activeEndDate,
  };

  const initialData = await getParentConcernDashboardData(initialFilters);

  return (
    <div className="shell">
      <Sidebar active="/parent-concern" />
      <main className="main">
        <ParentConcernDashboard
          initialData={initialData}
          initialFilters={initialFilters}
          defaultDateRange={defaultRange}
          fullDateRange={fullRange}
          fallbackForecastSeries={fullData.dailyTrend.map((d) => ({
            label: d.label,
            value: d.count,
          }))}
        />
      </main>
    </div>
  );
}
