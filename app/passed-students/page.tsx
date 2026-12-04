import Sidebar from "@/components/shell/Sidebar";
import PassedStudentsDashboard from "@/components/passed-students/PassedStudentsDashboard";
import { computePresetDates, type QuickDatePresetId } from "@/lib/date-presets";
import { getPassedStudentsDashboardData } from "@/lib/data/passed-students/service";
import type { PassedStudentsFilterParams } from "@/lib/data/passed-students/types";
import { pickValidOption, resolveInitialDateRange } from "@/lib/url-filters";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Passed Students Dashboard Analysis · NSE BI",
};

export default async function PassedStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const fullData = await getPassedStudentsDashboardData({});
  const fullRange = fullData.meta.dateRange;
  const opts = fullData.filterOptions;

  const dimensionFilters: Omit<PassedStudentsFilterParams, "startDate" | "endDate"> = {
    brand: pickValidOption(sp.brand, opts.brands),
    tierName: pickValidOption(sp.tierName, opts.tiers),
    region: pickValidOption(sp.region, opts.regions),
    cluster: pickValidOption(sp.cluster, opts.clusters),
    province: pickValidOption(sp.province, opts.provinces),
    cityName: pickValidOption(sp.cityName, opts.cities),
    campusName: pickValidOption(sp.campusName, opts.campuses),
    className: pickValidOption(sp.className, opts.classes),
    studentName: pickValidOption(sp.studentName, opts.students),
  };

  // Determine sensible default window (latest active 30D -> MTD -> YTD -> All) that has > 0 passed students
  let defaultRange = computePresetDates("last30", fullRange.endDate, fullRange);
  const candidatePresets: Exclude<QuickDatePresetId, "custom">[] = [
    "last30",
    "mtd",
    "ytd",
    "all",
  ];
  for (const preset of candidatePresets) {
    const candidateRange = computePresetDates(preset, fullRange.endDate, fullRange);
    const candidateData = await getPassedStudentsDashboardData(candidateRange);
    if (candidateData.kpis.totalPassedStudents > 0) {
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

  const initialFilters: PassedStudentsFilterParams = {
    ...dimensionFilters,
    startDate: activeStartDate,
    endDate: activeEndDate,
  };

  const initialData = await getPassedStudentsDashboardData(initialFilters);

  return (
    <div className="shell">
      <Sidebar active="/passed-students" />
      <main className="main">
        <PassedStudentsDashboard
          initialData={initialData}
          initialFilters={initialFilters}
          defaultDateRange={defaultRange}
          fullDateRange={fullRange}
          fallbackForecastSeries={fullData.monthlyTrend.map((m) => ({
            label: m.month,
            value: m.passedCount,
          }))}
        />
      </main>
    </div>
  );
}
