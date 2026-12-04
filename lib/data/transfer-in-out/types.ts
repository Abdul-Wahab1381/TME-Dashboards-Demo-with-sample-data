import type { DataNote } from "@/lib/unknown";

export interface TransferFilterParams {
  startDate?: string;
  endDate?: string;
  region?: string;
  province?: string;
  city?: string;
  campus?: string;
}

/**
 * Raw row shape returned by sample data query `Transfer_In_Out_test`
 * from `sample.Admission_Data.Transfer_In_Out`.
 */
export interface BigQueryTransferInOutRow {
  StudentID?: string | number | null;
  Student_ID?: string | number | null;
  FirstName?: string | null;
  LastName?: string | null;
  FullName?: string | null;
  Full_Name?: string | null;
  StudentName?: string | null;
  OldAdmissionNo?: string | null;
  Old_Admission_No?: string | null;
  AdmissionNoFrom?: string | null;
  NewAdmissionNo?: string | null;
  New_Admission_No?: string | null;
  AdmissionNoTo?: string | null;
  InOut?: "IN" | "OUT" | string | null;
  FromCampusName?: string | null;
  ToCampusName?: string | null;
  FromCampusCityName?: string | null;
  ToCampusCityName?: string | null;
  FromProvinceName?: string | null;
  ToProvinceName?: string | null;
  GradeFrom?: string | null;
  GradeTo?: string | null;
  SectionFrom?: string | null;
  SectionTo?: string | null;
  FromRegionCode?: string | null;
  ToRegionCode?: string | null;
  BranchFrom?: string | null;
  BranchTo?: string | null;
  Createdon?: string | { value?: string } | Date | null;
  CreatedOn?: string | { value?: string } | Date | null;
  Created_On?: string | { value?: string } | Date | null;
  TransferDate?: string | { value?: string } | Date | null;
  CreatedBy?: string | null;
  Created_By?: string | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  // Computed SQL alias columns from Transfer_In_Out_test
  Campus?: string | null;
  NetFlow?: number | string | null;
  City?: string | null;
  Province?: string | null;
  Grade?: string | null;
  Section?: string | null;
  RegionCode?: string | null;
  Branch?: string | null;
}

export interface MonthlyTransferPoint {
  month: string;
  monthIndex: number;
  totalTransfers: number;
}

export interface TransferInOutPair {
  name: string;
  studentsIn: number;
  studentsOut: number;
  netFlow: number;
}

export interface CampusTransferRow {
  campus: string;
  brand: string;
  region: string;
  province: string;
  city: string;
  studentsIn: number;
  studentsOut: number;
  netFlow: number;
}

export interface CityTransferRow {
  city: string;
  province: string;
  region: string;
  studentsIn: number;
  studentsOut: number;
  netFlow: number;
}

export interface ProvincePivotNode {
  province: string;
  studentsIn: number;
  studentsOut: number;
  netFlow: number;
  cities: {
    city: string;
    studentsIn: number;
    studentsOut: number;
    netFlow: number;
    campuses: {
      campus: string;
      studentsIn: number;
      studentsOut: number;
      netFlow: number;
    }[];
  }[];
}

export interface StudentTransferRecord {
  studentId: string;
  fullName: string;
  oldAdmissionNo: string;
  newAdmissionNo: string;
  fromCampus: string;
  toCampus: string;
  fromCity: string;
  toCity: string;
  province: string;
  region: string;
  brand: string;
  grade?: string;
  section?: string;
  inOut?: "IN" | "OUT";
  netFlow?: number;
  createdOn: string;
  createdDateIso: string;
  createdBy: string;
}

export interface TransferInOutDashboardData {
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
    regions: string[];
    provinces: string[];
    cities: string[];
    campuses: string[];
  };
  kpis: {
    totalTransfers: number;
    studentsIn: number;
    studentsOut: number;
    netFlow: number;
  };
  prevKpis?: {
    label: string;
    currentTotal?: number;
    currentIn?: number;
    currentOut?: number;
    currentNet?: number;
    totalTransfers: number;
    studentsIn: number;
    studentsOut: number;
    netFlow: number;
  };
  monthlyTransfers: MonthlyTransferPoint[];
  byBranch: TransferInOutPair[];
  byRegion: TransferInOutPair[];
  byCampus: CampusTransferRow[];
  byCity: CityTransferRow[];
  byProvince: TransferInOutPair[];
  pivotHierarchy: {
    provinces: ProvincePivotNode[];
    grandTotal: {
      studentsIn: number;
      studentsOut: number;
      netFlow: number;
    };
  };
  transferSummaryRows: StudentTransferRecord[];
}
