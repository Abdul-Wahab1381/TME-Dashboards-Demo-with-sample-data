import Sidebar from "@/components/shell/Sidebar";
import RecoveryDashboard from "@/components/recovery/RecoveryDashboard";
import { getRecoveryDashboardData } from "@/lib/data/recovery/service";
import type { InvoiceStatus, RecoveryFilterParams } from "@/lib/data/recovery/types";
import { isMonthJustStarted, isRunningMonth } from "@/lib/forecast";
import { pickValidOption } from "@/lib/url-filters";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "NSE Recovery Dashboard · NSE BI",
};

export default async function RecoveryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const fullData = await getRecoveryDashboardData({});
  const opts = fullData.filterOptions;
  // In the first week of a month the running billing month is 1-7 days of data ("15% realized"), so open
  // on the last complete period; the running one is still one click away.
  const newestPeriod = opts.periods[opts.periods.length - 1] ?? "";
  const latestPeriod = isMonthJustStarted()
    ? [...opts.periods].reverse().find((p) => !isRunningMonth(p)) ?? newestPeriod
    : newestPeriod;

  let activePeriod: string | undefined;
  if (sp.period === "all") {
    activePeriod = undefined;
  } else {
    const validUrlPeriod = pickValidOption(sp.period, opts.periods);
    activePeriod = validUrlPeriod ?? (latestPeriod || undefined);
  }

  const initialFilters: RecoveryFilterParams = {
    campus: pickValidOption(sp.campus, opts.campuses),
    className: pickValidOption(sp.className, opts.classes),
    subsidiary: pickValidOption(sp.subsidiary, opts.subsidiaries),
    period: activePeriod,
    studentName: pickValidOption(sp.studentName, opts.names),
    applyingTransaction: pickValidOption(
      sp.applyingTransaction,
      opts.applyingTransactions,
    ),
    status: pickValidOption(
      sp.status,
      opts.statuses as readonly string[],
    ) as InvoiceStatus | undefined,
    item: pickValidOption(sp.item, opts.items),
  };

  const hasFilter = Object.values(initialFilters).some(Boolean);
  let initialData = hasFilter
    ? await getRecoveryDashboardData(initialFilters)
    : fullData;

  let defaultPeriod = latestPeriod;
  if (!sp.period && initialData.kpis.totalInvoices === 0 && fullData.kpis.totalInvoices > 0) {
    initialFilters.period = undefined;
    initialData = await getRecoveryDashboardData(initialFilters);
    defaultPeriod = "";
  }

  return (
    <div className="shell">
      <Sidebar active="/recovery" />
      <main className="main">
        <RecoveryDashboard
          initialData={initialData}
          initialFilters={initialFilters}
          defaultPeriod={defaultPeriod}
          fallbackForecastSeries={fullData.monthlyAmountTrend.map((m) => ({
            label: m.period,
            value: m.recoveryAmount,
          }))}
        />
      </main>
    </div>
  );
}
