import type { DataNote } from "@/lib/unknown";

export type TurnoverDimensionKey =
  | "Designation"
  | "Department"
  | "BrandName"
  | "CampusName"
  | "EmploymentType"
  | "RegionCode";

export interface TurnoverFilterParams {
  brandName?: string;
  campusName?: string;
  provinceName?: string;
  campusCityName?: string;
  department?: string;
  designation?: string;
  employmentType?: string;
  regionCode?: string;
}

/**
 * Raw row shape returned by Query 1 (`Employees_Strength_calc`) from sample data.
 */
export interface BigQueryEmployeesStrengthCalcRow {
  RegionCode?: string | null;
  ProvinceName?: string | null;
  CampusCityName?: string | null;
  CampusID?: string | number | null;
  CampusName?: string | null;
  BrandName?: string | null;
  EmploymentType?: string | null;
  Department?: string | null;
  DepartmentShortCode?: string | null;
  Designation?: string | null;
  Gender?: string | null;
  Month?: string | { value?: string } | Date | null;
  EmployeeCount?: number | string | null;
  NewJoiners?: number | string | null;
  Leavers?: number | string | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape returned by Query 2 (`Employees_Strength`) from sample data.
 */
export interface BigQueryEmployeesStrengthRow {
  EmployeeID?: string | number | null;
  FullName?: string | null;
  EmployeeName?: string | null;
  Gender?: string | null;
  Department?: string | null;
  DepartmentShortCode?: string | null;
  Designation?: string | null;
  EmploymentType?: string | null;
  JobStatus?: string | null;
  BrandName?: string | null;
  CampusID?: string | number | null;
  CampusName?: string | null;
  CampusCityName?: string | null;
  CampusCity?: string | null;
  ProvinceName?: string | null;
  RegionCode?: string | null;
  JoiningDate?: string | { value?: string } | Date | null;
  LastWorkingDay?: string | { value?: string } | Date | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  GoogleAccounts?: string | null;
}

export interface TurnoverMonthlyRow {
  month: string;
  monthIndex: number;
  headcount: number;
  newJoiners: number;
  leavers: number;
  netChange: number;
  attritionPct: number;
}

export interface TurnoverEmployeeRecord {
  employeeId: string;
  fullName: string;
  gender: "Female" | "Male";
  department: string;
  departmentShortCode?: string;
  designation: string;
  employmentType: string;
  jobStatus: "Active" | "New Joiner (This Month)" | "Leaver (This Month)" | string;
  brandName: string;
  campusId?: string;
  campusName: string;
  campusCity: string;
  provinceName: string;
  regionCode: string;
  googleAccounts?: string;
  joiningDate?: string;
  lastWorkingDay?: string;
  uploadedAt?: string;
  activeHeadcountWeight: number;
  isNewJoinerThisMonth: number;
  isLeaverThisMonth: number;
}

/** What the browser receives per employee (only the columns the table displays). */
export type TurnoverEmployeeTableRow = Pick<
  TurnoverEmployeeRecord,
  | "employeeId"
  | "fullName"
  | "department"
  | "designation"
  | "employmentType"
  | "jobStatus"
  | "campusName"
  | "campusCity"
>;

export interface DimensionMetricRow {
  dimensionValue: string;
  headcount: number;
  newJoiners: number;
  leavers: number;
  attritionPct: number;
}

export interface GeoHierarchyProvinceNode {
  provinceName: string;
  headcount: number;
  newJoiners: number;
  leavers: number;
  cities: {
    cityName: string;
    headcount: number;
    campuses: {
      campusName: string;
      regionCode: string;
      headcount: number;
      newJoiners: number;
      leavers: number;
    }[];
  }[];
}

export interface RegionAttritionRow {
  regionCode: string;
  employeeCount: number;
  leavers: number;
  attritionPct: number;
}

export interface TurnoverDashboardData {
  meta: {
    mode: "bigquery";
    projectId: string;
    currentMonthLabel: string;
    dataUpdatedTill: string;
    refreshedAt: string;
    refreshRule: string;
    error?: string;
    /** Data-quality notes shown on the page (e.g. rows with Unknown region). */
    notes?: DataNote[];
  };
  filterOptions: {
    brands: string[];
    campuses: string[];
    provinces: string[];
    cities: string[];
    departments: string[];
    designations: string[];
    employmentTypes: string[];
    regionCodes: string[];
  };
  currentMonthKpis: {
    headcount: { current: number; prev: number; deltaPct: number };
    newJoiners: { current: number; prev: number; deltaPct: number };
    leavers: { current: number; prev: number; deltaPct: number };
    attritionPct: { current: number; prev: number; deltaPts: number };
  };
  monthlyAnalysis: TurnoverMonthlyRow[];
  genderDistribution: { name: string; value: number }[];
  dimensionBreakdowns: Record<TurnoverDimensionKey, DimensionMetricRow[]>;
  geoHierarchy: GeoHierarchyProvinceNode[];
  regionAttritionTable: RegionAttritionRow[];
  employeeDetailRows: TurnoverEmployeeTableRow[];
  /** All staff in the selection; employeeDetailRows holds only the first ones. */
  employeeDetailTotal?: number;
}
