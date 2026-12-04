import Sidebar from "@/components/shell/Sidebar";
import EmployeeSalaryDashboard from "@/components/employee-salary/EmployeeSalaryDashboard";
import { getEmployeeSalaryDashboardData } from "@/lib/data/employee-salary/service";
import type { EmployeeSalaryFilterParams, EmployeeType } from "@/lib/data/employee-salary/types";
import { pickValidOption } from "@/lib/url-filters";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Employee Salary Dashboard · NSE BI",
};

export default async function EmployeeSalaryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const fullData = await getEmployeeSalaryDashboardData({});
  const opts = fullData.filterOptions;
  const latestPayMonth =
    opts.payMonths[opts.payMonths.length - 1] ?? "";

  let activePayMonth: string | undefined;
  if (sp.payMonth === "all") {
    activePayMonth = undefined;
  } else {
    const validUrlMonth = pickValidOption(sp.payMonth, opts.payMonths);
    activePayMonth = validUrlMonth ?? (latestPayMonth || undefined);
  }

  const initialFilters: EmployeeSalaryFilterParams = {
    department: pickValidOption(sp.department, opts.departments),
    campusName: pickValidOption(sp.campusName, opts.campusNames),
    regionCode: pickValidOption(sp.regionCode, opts.regionCodes),
    employeeType: pickValidOption(
      sp.employeeType,
      opts.employeeTypes as readonly string[],
    ) as EmployeeType | undefined,
    employeeName: pickValidOption(sp.employeeName, opts.employeeNames),
    payMonth: activePayMonth,
  };

  const hasFilter = Object.values(initialFilters).some(Boolean);
  let initialData = hasFilter
    ? await getEmployeeSalaryDashboardData(initialFilters)
    : fullData;

  let defaultPayMonth = latestPayMonth;
  if (!sp.payMonth && initialData.employeeDetailRows.length === 0 && fullData.employeeDetailRows.length > 0) {
    initialFilters.payMonth = undefined;
    initialData = await getEmployeeSalaryDashboardData(initialFilters);
    defaultPayMonth = "";
  }

  return (
    <div className="shell">
      <Sidebar active="/employee-salary" />
      <main className="main">
        <EmployeeSalaryDashboard
          initialData={initialData}
          initialFilters={initialFilters}
          defaultPayMonth={defaultPayMonth}
          fallbackForecastSeries={fullData.grossVsNetTrend.map((m) => ({
            label: m.payMonth,
            value: m.TotalGrossSalary,
          }))}
        />
      </main>
    </div>
  );
}
