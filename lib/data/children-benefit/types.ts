import type { DataNote } from "@/lib/unknown";

// Shapes shared by server (data) and browser (charts).
// The browser only ever receives these AGGREGATED shapes — never the full raw table.

export type Status = "Active" | "SOS" | "Suspended";
export type Discount = 100 | 50 | 25;

/**
 * Raw row shape returned by the sample data `Employees_Child` query
 * (`sample.HRMS.Employees_Child` at `MAX(Uploaded_At)`).
 */
export interface BigQueryEmployeesChildRow {
  EmployeeID?: string | number | null;
  EmpID?: string | number | null;
  Employee_ID?: string | number | null;
  EmployeeCode?: string | number | null;
  EmployeeName?: string | null;
  EmpName?: string | null;
  Employee_Name?: string | null;
  ParentName?: string | null;
  Department?: string | null;
  DepartmentName?: string | null;
  Department_Name?: string | null;
  EmpDepartment?: string | null;
  RegionCode?: string | null;
  Region?: string | null;
  ProvinceName?: string | null;
  Province_Name?: string | null;
  Province?: string | null;
  CampusCityName?: string | null;
  CityName?: string | null;
  City_Name?: string | null;
  City?: string | null;
  ClusterName?: string | null;
  Cluster_Name?: string | null;
  Cluster?: string | null;
  CampusName?: string | null;
  BranchName?: string | null;
  Branch_Name?: string | null;
  Branch?: string | null;
  Campus?: string | null;
  BrandName?: string | null;
  Brand_name?: string | null;
  Brand?: string | null;
  TierCode?: string | null;
  TierName?: string | null;
  Tier?: string | null;
  Discount?: number | string | null;
  DiscountType?: number | string | null;
  DiscountPercentage?: number | string | null;
  Discount_Percentage?: number | string | null;
  FeeDiscount?: number | string | null;
  WaiverPercentage?: number | string | null;
  Status?: string | null;
  AdmissionStatus?: string | null;
  StudentStatus?: string | null;
  EnrollmentStatus?: string | null;
  ChildStatus?: string | null;
  AdmissionDate?: string | { value?: string } | Date | null;
  AdmissionDateRaw?: string | { value?: string } | Date | null;
  Admission_Date?: string | { value?: string } | Date | null;
  AdmissionYear?: number | string | null;
  StudentID?: string | number | null;
  ChildID?: string | number | null;
  Uploaded_At?: string | { value?: string } | Date | null;
}

export interface ChildRecord {
  childRef: string; // anonymous reference, no child name
  empId: number;
  empName: string;
  department: string;
  region: string;
  province: string;
  city: string;
  cluster: string;
  branch: string;
  brand: string;
  tier: string;
  discount: Discount;
  status: Status;
  admissionYear: number;
  admissionMonth: number; // 1-12
}

export interface Filters {
  region?: string;
  brand?: string;
  branch?: string;
  discount?: string;
  status?: string;
}

export interface NameValue { name: string; value: number }

export interface ChildrenBenefitView {
  meta: { mode: "bigquery"; dataUpdatedTill: string; refreshedAt: string; refreshRule: string; error?: string; notes?: DataNote[] };
  options: { region: string[]; brand: string[]; branch: string[]; discount: string[]; status: string[] };
  totals: { employees: number; children: number; avgPerEmp: number; full: number; half: number; quarter: number };
  growth: { year: string; children: number }[];
  discount: NameValue[];
  status: NameValue[];
  tier: NameValue[];
  brand: NameValue[];
  regions: { region: string; active: number; sos: number; suspended: number; total: number }[];
  branchesTop: { branch: string; region: string; active: number; sos: number; suspended: number; total: number }[];
  departments: { department: string; employees: number; children: number }[];
  topEmployees: { empId: number; empName: string; department: string; branch: string; children: number }[];
  rows: Omit<ChildRecord, "province" | "cluster" | "admissionMonth">[]; // capped detail rows
  rowsTotal: number;
}
