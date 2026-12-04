import type { DataNote } from "@/lib/unknown";

export type DatePreset =
  | "mtd"
  | "last7"
  | "last30"
  | "quarter"
  | "ytd"
  | "custom";

export interface OnePagerFilterParams {
  startDate?: string;
  endDate?: string;
  includeToday?: boolean;
  preset?: DatePreset;
}

/**
 * Raw row shape for Query 1 (`Strength_first_selected_date`) and Query 6 (`Strength_last_selected_date`)
 * from `sample.Admission_Data.Strength`.
 */
export interface BigQueryStrengthRow {
  CampusID?: string | number | null;
  CampusName?: string | null;
  RegionCode?: string | null;
  StudentID?: string | number | null;
  AdmissionNo?: string | number | null;
  StrengthCount?: number | string | null;
  Counts?: number | string | null;
  AdmissionDateRaw?: string | { value?: string } | Date | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  Term?: string | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape for Query 2 (`Total_SOS`) from `sample.Admission_Data.Total_SOS`.
 */
export interface BigQueryTotalSosRow {
  CampusID?: string | number | null;
  CampusName?: string | null;
  RegionCode?: string | null;
  StudentID?: string | number | null;
  TierCode?: string | null;
  Tier_Code?: string | null;
  TierName?: string | null;
  Tier?: string | null;
  SOSDate?: string | { value?: string } | Date | null;
  AdmissionDateRaw?: string | { value?: string } | Date | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  Counts?: number | string | null;
  Term?: string | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape for Query 3 (`Daily_Register`) and Query 4 (`Daily_Register By Latest Added Date`)
 * from `sample.Footfall_and_Daily_Reg_Data.Daily_Register`.
 */
export interface BigQueryDailyRegisterRow {
  CampusID?: string | number | null;
  CampusName?: string | null;
  Campus_Name?: string | null;
  RegionCode?: string | null;
  ChecklistType?: string | null;
  Checklist_Type?: string | null;
  Counts?: number | string | null;
  AddedOn?: string | { value?: string } | Date | null;
  Date?: string | { value?: string } | Date | null;
  Remaining_Target_c?: number | string | null;
  Target_Achieved_c?: number | string | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape for Query 5 (`Total_Admissions`) from `sample.Admission_Data.Total_Admissions`.
 */
export interface BigQueryTotalAdmissionsRow {
  CampusId?: string | number | null;
  CampusID?: string | number | null;
  CampusName?: string | null;
  RegionCode?: string | null;
  StudentID?: string | number | null;
  SourceName?: string | null;
  Source?: string | null;
  AdmissionSource?: string | null;
  LeadSource?: string | null;
  Channel?: string | null;
  AdmissionDateRaw?: string | { value?: string } | Date | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  Counts?: number | string | null;
  Term?: string | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape for Query 7 (`Daily_Register_Targets_Funnel`).
 */
export interface BigQueryDailyRegisterFunnelRow {
  Category?: "Total" | "Achieved" | "Remaining" | string | null;
  CampusID?: string | number | null;
  CampusName?: string | null;
  Value?: number | string | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape for Query 8 (`Footfall`) from `sample.Footfall_and_Daily_Reg_Data.Footfall`.
 */
export interface BigQueryOnePagerFootfallRow {
  CampusID?: string | number | null;
  CampusName?: string | null;
  RegionCode?: string | null;
  VisitTypeName?: string | null;
  VisitType?: string | null;
  Visit_Type?: string | null;
  Purpose?: string | null;
  Counts?: number | string | null;
  Visitors?: number | string | null;
  Date?: string | { value?: string } | Date | null;
  AddedOn?: string | { value?: string } | Date | null;
  VisitDate?: string | { value?: string } | Date | null;
  GoogleAccounts?: string | null;
}

export interface MetricWithComparison {
  label: string;
  current: number;
  previous: number;
  deltaCount: number;
  deltaPct: number;
}

export interface FootfallVisitRow {
  visitType: string;
  count: number;
  prevCount: number;
  deltaPct: number;
}

export interface CampusRegisterRow {
  campusName: string;
  region: string;
  totalTarget: number;
  achieved: number;
  remaining: number;
  achievementPct: number;
}

export interface AdmissionSourceRow {
  source: string;
  admissions: number;
  prevAdmissions: number;
  deltaPct: number;
}

export interface WithdrawalTierRow {
  tierCode: string;
  tierLabel: string;
  withdrawals: number;
  prevWithdrawals: number;
  deltaPct: number;
}

export interface OnePagerDailyActivityRecord {
  date: string; // YYYY-MM-DD
  campusName: string;
  region: string;
  footfallByType: Record<string, number>;
  registers: {
    walkIns: number;
    campusTour: number;
    aptBooked: number;
    paidAdm: number;
    billGenerated: number;
    closedAdm: number;
  };
  admissionsBySource: Record<string, number>;
  withdrawalsByTier: Record<string, number>;
}

export interface OnePagerDashboardData {
  meta: {
    mode: "bigquery";
    projectId: string;
    dataUpdatedTill: string;
    refreshedAt: string;
    refreshRule: string;
    /** Data-quality notes shown on the page (e.g. rows with Unknown region). */
    notes?: DataNote[];
    error?: string;
    selectedRange: {
      startDate: string;
      endDate: string;
      includeToday: boolean;
      daysCount: number;
      prevStartDate: string;
      prevEndDate: string;
    };
  };
  footfall: {
    summary: MetricWithComparison;
    byVisitType: FootfallVisitRow[];
  };
  dailyRegisters: {
    miniKpis: {
      walkIns: MetricWithComparison;
      campusTour: MetricWithComparison;
      aptBooked: MetricWithComparison;
      paidAdm: MetricWithComparison;
      billGenerated: MetricWithComparison;
      closedAdm: MetricWithComparison;
    };
    campusTable: CampusRegisterRow[];
  };
  campusTargetsChart: {
    campusName: string;
    shortName: string;
    Target: number;
    Achieved: number;
    Remaining: number;
  }[];
  admissions: {
    summary: MetricWithComparison;
    bySource: AdmissionSourceRow[];
    /** Same window last year and the following window last year, for the seasonal forecast. */
    seasonal?: { lastYearSameWindow: number; lastYearNextWindow: number; nextStart: string; nextEnd: string };
  };
  withdrawals: {
    summary: MetricWithComparison;
    byTier: WithdrawalTierRow[];
  };
  netGrowthAndStrength: {
    netGrowth: MetricWithComparison;
    openingStrength: number;
    closingStrength: number;
    absoluteChange: number;
    admissionsCount: number;
    sosWithdrawalsCount: number;
    growthPct: number;
    prevGrowthPct: number;
    formula: string;
    note: string;
  };
}
