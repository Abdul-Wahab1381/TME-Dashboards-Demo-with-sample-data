import Sidebar from "@/components/shell/Sidebar";
import TransferInOutDashboard from "@/components/transfer-in-out/TransferInOutDashboard";
import { getTransferInOutDashboardData } from "@/lib/data/transfer-in-out/service";
import type { TransferFilterParams } from "@/lib/data/transfer-in-out/types";
import { pickValidOption, resolveInitialDateRange } from "@/lib/url-filters";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "NSE Std Transfer In & Out Dashboard · NSE BI",
};

export default async function TransferInOutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const fullData = await getTransferInOutDashboardData({});
  const fullRange = fullData.meta.dateRange;
  const opts = fullData.filterOptions;

  const resolvedDate = resolveInitialDateRange({
    spStart: sp.startDate,
    spEnd: sp.endDate,
    spPreset: sp.preset,
    fullRange,
    defaultPreset: "last30",
  });
  // Opens on the last 30 days of data (same as Footfall / Parent Concern); "All" stays one click away.
  const defaultRange = resolveInitialDateRange({ fullRange, defaultPreset: "last30" });

  const initialFilters: TransferFilterParams = {
    startDate: resolvedDate.startDate,
    endDate: resolvedDate.endDate,
    region: pickValidOption(sp.region, opts.regions),
    province: pickValidOption(sp.province, opts.provinces),
    city: pickValidOption(sp.city, opts.cities),
    campus: pickValidOption(sp.campus, opts.campuses),
  };

  const hasFilter =
    Boolean(initialFilters.region) ||
    Boolean(initialFilters.province) ||
    Boolean(initialFilters.city) ||
    Boolean(initialFilters.campus) ||
    initialFilters.startDate !== fullRange.startDate ||
    initialFilters.endDate !== fullRange.endDate;

  const initialData = hasFilter
    ? await getTransferInOutDashboardData(initialFilters)
    : fullData;

  return (
    <div className="shell">
      <Sidebar active="/transfer-in-out" />
      <main className="main">
        <TransferInOutDashboard
          initialData={initialData}
          initialFilters={initialFilters}
          defaultDateRange={{ startDate: defaultRange.startDate, endDate: defaultRange.endDate }}
          fullDateRange={fullRange}
          fallbackForecastSeries={fullData.monthlyTransfers.map((m) => ({
            label: m.month,
            value: m.totalTransfers,
          }))}
        />
      </main>
    </div>
  );
}
