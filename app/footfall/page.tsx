import Sidebar from "@/components/shell/Sidebar";
import FootfallDashboard from "@/components/footfall/FootfallDashboard";
import { computePresetDates, type QuickDatePresetId } from "@/lib/date-presets";
import { getFootfallDashboardData } from "@/lib/data/footfall/service";
import type { FootfallFilterParams } from "@/lib/data/footfall/types";
import { pickValidOption, resolveInitialDateRange } from "@/lib/url-filters";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "NSE Footfall Dashboard · NSE BI",
};

export default async function FootfallPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const fullData = await getFootfallDashboardData({});
  const fullRange = fullData.meta.dateRange;
  const opts = fullData.filterOptions;

  const dimensionFilters: Omit<FootfallFilterParams, "startDate" | "endDate"> = {
    province: pickValidOption(sp.province, opts.provinces),
    city: pickValidOption(sp.city, opts.cities),
    campus: pickValidOption(sp.campus, opts.campuses),
    visitType: pickValidOption(sp.visitType, opts.visitTypes),
  };

  // Determine sensible default window (latest active 30D -> MTD -> YTD -> All) that has > 0 visitors
  let defaultRange = computePresetDates("last30", fullRange.endDate, fullRange);
  const candidatePresets: Exclude<QuickDatePresetId, "custom">[] = [
    "last30",
    "mtd",
    "ytd",
    "all",
  ];
  for (const preset of candidatePresets) {
    const candidateRange = computePresetDates(preset, fullRange.endDate, fullRange);
    const candidateData = await getFootfallDashboardData(candidateRange);
    if (candidateData.kpis.totalVisitors > 0) {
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

  const initialFilters: FootfallFilterParams = {
    ...dimensionFilters,
    startDate: activeStartDate,
    endDate: activeEndDate,
  };

  const initialData = await getFootfallDashboardData(initialFilters);

  return (
    <div className="shell">
      <Sidebar active="/footfall" />
      <main className="main">
        <FootfallDashboard
          initialData={initialData}
          initialFilters={initialFilters}
          defaultDateRange={defaultRange}
          fullDateRange={fullRange}
          fallbackForecastSeries={fullData.dailyTrend.map((d) => ({
            label: d.label,
            value: d.visitors,
          }))}
        />
      </main>
    </div>
  );
}
