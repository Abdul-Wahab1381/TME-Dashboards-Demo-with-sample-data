import Sidebar from "@/components/shell/Sidebar";
import TurnoverDashboard from "@/components/turnover/TurnoverDashboard";
import { getTurnoverDashboardData } from "@/lib/data/turnover/service";
import type {
  TurnoverDimensionKey,
  TurnoverFilterParams,
} from "@/lib/data/turnover/types";
import { pickValidOption } from "@/lib/url-filters";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "NSE Turnover Dashboard · NSE BI",
};

const VALID_DIMENSIONS: readonly TurnoverDimensionKey[] = [
  "Designation",
  "Department",
  "BrandName",
  "CampusName",
  "EmploymentType",
  "RegionCode",
];

export default async function TurnoverPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const fullData = await getTurnoverDashboardData({});
  const opts = fullData.filterOptions;

  const initialFilters: TurnoverFilterParams = {
    regionCode: pickValidOption(sp.regionCode, opts.regionCodes),
    brandName: pickValidOption(sp.brandName, opts.brands),
    campusName: pickValidOption(sp.campusName, opts.campuses),
    department: pickValidOption(sp.department, opts.departments),
    provinceName: pickValidOption(sp.provinceName, opts.provinces),
    campusCityName: pickValidOption(sp.campusCityName, opts.cities),
    designation: pickValidOption(sp.designation, opts.designations),
    employmentType: pickValidOption(sp.employmentType, opts.employmentTypes),
  };

  const initialDimension =
    pickValidOption(sp.dimension, VALID_DIMENSIONS) ?? "Designation";

  const hasFilter = Object.values(initialFilters).some(Boolean);
  const initialData = hasFilter
    ? await getTurnoverDashboardData(initialFilters)
    : fullData;

  return (
    <div className="shell">
      <Sidebar active="/turnover" />
      <main className="main">
        <TurnoverDashboard
          initialData={initialData}
          initialFilters={initialFilters}
          initialDimension={initialDimension}
          fallbackForecastSeries={fullData.monthlyAnalysis.map((m) => ({
            label: m.month,
            value: m.attritionPct,
          }))}
        />
      </main>
    </div>
  );
}
