/*
  Stand-in for the BigQuery client used by the raw-row dashboards.
  It looks at which table a query reads and returns sample rows with the same columns.
*/
import * as raw from "./raw";

type Row = Record<string, unknown>;
export type BigQueryClientLike = {
  query(options: { query: string; params?: Record<string, unknown> }): Promise<[Row[]]>;
};

function rowsFor(q: string): Row[] {
  const has = (s: string) => q.includes(s);
  if (has("Employees_Child")) return has("SELECT EmpID") ? raw.childrenRows().filter((r) => raw.childrenPrevRows().includes(r)) : raw.childrenRows();
  if (has("Visiting_Feedback")) return raw.feedbackRows();
  if (has("Passed_out")) return raw.passedRows();
  if (has("Transfer_In_Out")) return raw.transferRows();
  if (has("Employee_Salary`")) return [];
  if (has("Employee_Salary_NetS")) return raw.salaryRows();
  if (has("Employees_Strength")) return has("WITH base AS") ? raw.employeeCalcRows() : raw.employeeStrengthRows();
  if (has("top_names AS")) return raw.recoveryStudentRows();
  if (has("inv_item AS")) return raw.recoveryItemRows();
  if (has("FROM inv\n") || has("inv AS (")) return raw.recoveryInvoiceRows();
  // one-pager aggregates
  if (has("StrengthCount")) return raw.strengthSeries();
  if (has("Admission_Data.Total_SOS")) return raw.sosDaily();
  if (has("Admission_Data.Total_Admissions")) return raw.admissionsDaily();
  if (has("'Total' AS Category")) return raw.funnelRows();
  if (has("SUM(CASE WHEN Visitors")) return raw.footfallDailyAgg();
  if (has("Remaining_Target_c")) return raw.dailyRegisterLatest();
  if (has("ANY_VALUE(CampusName)") && has("Daily_Register")) return raw.dailyRegisterRows().map((r) => ({ ...r })); // one-pager daily register
  // footfall dashboard
  if (has("VisitTypeName")) return raw.footfallRows();
  if (has("Daily_Register")) return raw.dailyRegisterRows();
  return [];
}

export const mockBigQuery: BigQueryClientLike = {
  async query({ query }) {
    const rows = rowsFor(query);
    if (process.env.MOCK_DEBUG) console.log(`[mock] rows=${rows.length} :: ${query.replace(/\s+/g, " ").slice(0, 110)}`);
    return [rows];
  },
};
