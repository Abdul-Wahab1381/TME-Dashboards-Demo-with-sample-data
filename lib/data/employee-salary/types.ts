import type { DataNote } from "@/lib/unknown";

export type EmployeeType =
  | "Permanent Faculty"
  | "Management & Corporate"
  | "Contractual Faculty"
  | "Visiting & Adjunct"
  | "Support & Admin Staff"
  | (string & {});

/**
 * Raw row shape returned by Query 1 (`Employee_Salary_NetS`)
 * from `sample.HRMS.Employee_Salary_NetS` joined with `Service_Hub.Tickets` and `Emails_By_Campus`.
 */
export interface BigQueryEmployeeSalaryNetSRow {
  EmployeeID?: string | number | null;
  EmployeeId?: string | number | null;
  EmployeeCode?: string | number | null;
  EmpCode?: string | number | null;
  EmployeeName?: string | null;
  Employee_Name?: string | null;
  FullName?: string | null;
  Name?: string | null;
  Department?: string | null;
  DepartmentName?: string | null;
  Designation?: string | null;
  JobTitle?: string | null;
  CampusCode?: string | number | null;
  BranchCode?: string | number | null;
  CampusName?: string | null;
  Campus?: string | null;
  RegionCode?: string | null;
  Region?: string | null;
  EmployeeType?: string | null;
  Employee_Type?: string | null;
  EmploymentType?: string | null;
  PayMonth?: string | null;
  MonthYearDate?: string | { value?: string } | Date | null;
  TotalGrossSalary?: number | string | null;
  GrossSalary?: number | string | null;
  Gross_Salary?: number | string | null;
  BasicSalary?: number | string | null;
  TotalDeduction?: number | string | null;
  Total_Deduction?: number | string | null;
  Deduction?: number | string | null;
  NetSalary?: number | string | null;
  Net_Salary?: number | string | null;
  NetPay?: number | string | null;
  Tax?: number | string | null;
  IncomeTax?: number | string | null;
  ProvidentFund?: number | string | null;
  Provident_Fund?: number | string | null;
  PF?: number | string | null;
  HealthInsurance?: number | string | null;
  Health_Insurance?: number | string | null;
  MedicalInsurance?: number | string | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape returned by Query 2 (`Employee_Salary`)
 * from `sample.HRMS.Employee_Salary`.
 */
export type BigQueryEmployeeSalaryRow = BigQueryEmployeeSalaryNetSRow;

export interface EmployeeSalaryFilterParams {
  department?: string;
  campusName?: string;
  regionCode?: string;
  employeeType?: EmployeeType | "";
  employeeName?: string;
  payMonth?: string;
}

export interface EmployeePayrollRecord {
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  campusName: string;
  regionCode: string;
  employeeType: EmployeeType;
  payMonth: string; // e.g. "Jan 2026" .. "Oct 2026"
  payYear: string; // e.g. "2024", "2025", "2026"
  monthSort: number;
  grossSalary: number;
  tax: number;
  providentFund: number;
  healthInsurance: number;
  totalDeduction: number;
  netSalary: number;
}

export interface MonthlyGrossVsNetPoint {
  payMonth: string;
  TotalGrossSalary: number;
  NetSalary: number;
}

export interface YearlyGrossVsHcPoint {
  year: string;
  TotalGrossSalary: number;
  AvgMonthlyHC: number;
}

export interface MonthlyDeductionBreakdownPoint {
  payMonth: string;
  TotalDeduction: number;
  Tax: number;
  ProvidentFund: number;
  HealthInsurance: number;
}

export interface SalaryDimensionBreakdownRow {
  name: string;
  avgMonthlyHC: number;
  avgSalaryPerEmployee: number;
  totalGrossSalary: number;
}

export interface EmployeeSalaryDetailRow {
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  campusName: string;
  regionCode: string;
  employeeType: EmployeeType;
  avgMonthlySalary: number;
  avgMonthlyDeduction: number;
  avgNetSalary: number;
}

export interface EmployeeSalaryDashboardData {
  meta: {
    mode: "bigquery";
    projectId: string;
    updatedTillMonth: string;
    refreshedAt: string;
    refreshRule: string;
    /** Data-quality notes shown on the page (e.g. rows with Unknown region). */
    notes?: DataNote[];
    error?: string;
  };
  filterOptions: {
    departments: string[];
    campusNames: string[];
    regionCodes: string[];
    employeeTypes: EmployeeType[];
    employeeNames: string[];
    payMonths: string[];
  };
  kpis: {
    totalGrossSalary: number;
    totalDeduction: number;
    netSalary: number;
    highestAvgSalaryCampus: {
      campusName: string;
      avgSalary: number;
    };
    highestAvgSalaryDepartment: {
      department: string;
      avgSalary: number;
    };
  };
  prevKpis?: {
    label: string;
    currentGross?: number;
    currentDeduction?: number;
    currentNet?: number;
    currentTopCampusAvg?: number;
    currentTopDeptAvg?: number;
    totalGrossSalary: number;
    totalDeduction: number;
    netSalary: number;
    topCampusAvgSalary: number;
    topDeptAvgSalary: number;
  };
  grossVsNetTrend: MonthlyGrossVsNetPoint[];
  yearlyGrossVsHc: YearlyGrossVsHcPoint[];
  deductionsTrend: MonthlyDeductionBreakdownPoint[];
  campusBreakdown: SalaryDimensionBreakdownRow[];
  departmentBreakdown: SalaryDimensionBreakdownRow[];
  designationBreakdown: SalaryDimensionBreakdownRow[];
  employeeTypeBreakdown: SalaryDimensionBreakdownRow[];
  employeeDetailRows: EmployeeSalaryDetailRow[];
  /** All employees in the selection; employeeDetailRows holds only the top ones by salary. */
  employeeDetailTotal?: number;
}

