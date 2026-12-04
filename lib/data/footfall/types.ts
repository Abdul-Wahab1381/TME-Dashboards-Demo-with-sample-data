import type { DataNote } from "@/lib/unknown";

export interface FootfallFilterParams {
  province?: string;
  city?: string;
  campus?: string;
  visitType?: string;
  startDate?: string;
  endDate?: string;
}

/**
 * Raw row shape returned by Query 1 (`Daily_Register`)
 * from `sample.Footfall_and_Daily_Reg_Data.Daily_Register`
 * joined with `sample.Dashboard_Security_and_Access_Management.Emails_By_Campus`.
 */
export interface BigQueryFootfallDailyRegisterRow {
  CampusID?: string | number | null;
  CampusName?: string | null;
  Campus_Name?: string | null;
  Campus?: string | null;
  CampusCityName?: string | null;
  CityName?: string | null;
  City?: string | null;
  ProvinceName?: string | null;
  Province?: string | null;
  RegionCode?: string | null;
  ChecklistType?: string | null;
  Checklist_Type?: string | null;
  VisitType?: string | null;
  Counts?: number | string | null;
  AddedOn?: string | { value?: string } | Date | null;
  Date?: string | { value?: string } | Date | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape returned by Query 2 (`Footfall`)
 * from `sample.Footfall_and_Daily_Reg_Data.Footfall`
 * joined with `sample.Dashboard_Security_and_Access_Management.Emails_By_Campus`.
 */
export interface BigQueryFootfallRow {
  CampusID?: string | number | null;
  CampusName?: string | null;
  Campus_Name?: string | null;
  Campus?: string | null;
  CampusCityName?: string | null;
  CityName?: string | null;
  City?: string | null;
  ProvinceName?: string | null;
  Province?: string | null;
  RegionCode?: string | null;
  VisitTypeName?: string | null;
  VisitType?: string | null;
  Visit_Type?: string | null;
  Purpose?: string | null;
  VisitPurpose?: string | null;
  Category?: string | null;
  Counts?: number | string | null;
  Visitors?: number | string | null;
  NoOfVisitors?: number | string | null;
  TotalVisitors?: number | string | null;
  Date?: string | { value?: string } | Date | null;
  VisitDate?: string | { value?: string } | Date | null;
  AddedOn?: string | { value?: string } | Date | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  GoogleAccounts?: string | null;
}

export interface FootfallDailyRecord {
  date: string; // YYYY-MM-DD
  dateLabel: string; // e.g., "Nov 01"
  weekday: string; // "Mon".."Sun"
  province: string;
  city: string;
  campus: string;
  visitType: string;
  visitors: number;
  missingVisitorCountRows?: number;
}

export interface FootfallDailyTrendPoint {
  date: string;
  label: string;
  visitors: number;
}

export interface FootfallWeekdaySharePoint {
  weekday: string;
  visitors: number;
  sharePct: number;
}

export interface FootfallShareRow {
  name: string;
  visitors: number;
  sharePct: number;
}

export interface FootfallDailyCampusDetailRow {
  date: string;
  campus: string;
  city: string;
  province: string;
  visitType: string;
  visitors: number;
}

export interface FootfallDashboardData {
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
    missingVisitorCountRows: number;
  };
  filterOptions: {
    provinces: string[];
    cities: string[];
    campuses: string[];
    visitTypes: string[];
  };
  kpis: {
    totalVisitors: number;
    avgVisitorsPerDay: number;
    topVisitType: {
      name: string;
      visitors: number;
    };
    topCampus: {
      name: string;
      visitors: number;
    };
  };
  prevKpis?: {
    label: string;
    currentVisitors?: number;
    currentAvgPerDay?: number;
    currentTopVisitTypeVisitors?: number;
    currentTopCampusVisitors?: number;
    totalVisitors: number;
    avgVisitorsPerDay: number;
    topVisitTypeVisitors: number;
    topCampusVisitors: number;
  };
  dailyTrend: FootfallDailyTrendPoint[];
  byWeekday: FootfallWeekdaySharePoint[];
  byProvince: FootfallShareRow[];
  top10Cities: FootfallShareRow[];
  byVisitType: FootfallShareRow[];
  byCampus: FootfallShareRow[];
  dailyDetailRows: FootfallDailyCampusDetailRow[];
}

