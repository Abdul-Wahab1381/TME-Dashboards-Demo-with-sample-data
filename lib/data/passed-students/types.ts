import type { DataNote } from "@/lib/unknown";

export interface PassedStudentsFilterParams {
  brand?: string;
  tierName?: string;
  region?: string;
  cluster?: string;
  startDate?: string;
  endDate?: string;
  cityName?: string;
  province?: string;
  campusName?: string;
  className?: string;
  studentName?: string;
}

/**
 * Raw row shape returned by sample data query `Passed_out`
 * from `sample.Admission_Data.Passed_out`.
 */
export interface BigQueryPassedOutRow {
  studentId?: string | number | null;
  StudentID?: string | number | null;
  Student_ID?: string | number | null;
  AdmissionNo?: string | number | null;
  StudentName?: string | null;
  Student_Name?: string | null;
  FirstName?: string | null;
  LastName?: string | null;
  FullName?: string | null;
  Name?: string | null;
  Brand?: string | null;
  BrandName?: string | null;
  Brand_Name?: string | null;
  Region?: string | null;
  RegionCode?: string | null;
  Region_Code?: string | null;
  Tier?: string | null;
  TierName?: string | null;
  Tier_Name?: string | null;
  TierCode?: string | null;
  Cluster?: string | null;
  ClusterName?: string | null;
  Cluster_Name?: string | null;
  cluster_Name?: string | null;
  Province?: string | null;
  ProvinceName?: string | null;
  Province_Name?: string | null;
  CityName?: string | null;
  City_Name?: string | null;
  CampusCityName?: string | null;
  Campus_City?: string | null;
  City?: string | null;
  CampusName?: string | null;
  Campus_Name?: string | null;
  Campus?: string | null;
  ClassName?: string | null;
  Class_Name?: string | null;
  Class?: string | null;
  Grade?: string | null;
  Admission_Date_Raw?: string | { value?: string } | Date | null;
  AdmissionDate?: string | { value?: string } | Date | null;
  Admission_Date?: string | { value?: string } | Date | null;
  ActionDate?: string | { value?: string } | Date | null;
  PassedDate?: string | { value?: string } | Date | null;
  Passed_Date?: string | { value?: string } | Date | null;
  PassOutDate?: string | { value?: string } | Date | null;
  Pass_Out_Date?: string | { value?: string } | Date | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  Duration?: number | string | null;
  DurationYears?: number | string | null;
  YearsToPassOut?: number | string | null;
  Tenure_Years?: number | string | null;
}

export interface PassedMonthlyTrendPoint {
  month: string;
  monthIndex: number;
  passedCount: number;
}

export interface RankedShareRow {
  name: string;
  count: number;
  sharePct: number;
}

export interface PassedStudentRawRecord {
  studentId: string;
  studentName: string;
  brand: string;
  region: string;
  tier: string;
  cluster: string;
  province: string;
  cityName: string;
  campusName: string;
  className: string;
  admissionDate: string;
  passedDate: string;
  passedDateIso: string;
  durationYears: number;
  durationLabel: string;
}

export interface PassedStudentsDashboardData {
  meta: {
    mode: "bigquery";
    projectId: string;
    dataUpdatedTill: string;
    refreshedAt: string;
    refreshRule: string;
    /** Data-quality notes shown on the page (e.g. rows with Unknown region). */
    notes?: DataNote[];
    error?: string;
    dateRange: {
      startDate: string;
      endDate: string;
    };
  };
  filterOptions: {
    brands: string[];
    tiers: string[];
    regions: string[];
    clusters: string[];
    cities: string[];
    provinces: string[];
    campuses: string[];
    classes: string[];
    students: string[];
  };
  kpis: {
    totalPassedStudents: number;
    avgYearsToPassOut: number;
  };
  prevKpis?: {
    label: string;
    currentPassed?: number;
    currentAvgYears?: number;
    totalPassedStudents: number;
    avgYearsToPassOut: number;
  };
  monthlyTrend: PassedMonthlyTrendPoint[];
  byBrand: RankedShareRow[];
  byRegion: RankedShareRow[];
  byCluster: RankedShareRow[];
  byCampus: RankedShareRow[];
  byCity: RankedShareRow[];
  byClassName: RankedShareRow[];
  byTierName: RankedShareRow[];
  byProvince: RankedShareRow[];
  rawStudentRows: PassedStudentRawRecord[];
}
