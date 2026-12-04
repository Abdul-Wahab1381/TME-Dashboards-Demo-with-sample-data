import type { DataNote } from "@/lib/unknown";

export interface ParentConcernFilterParams {
  regionCode?: string;
  clusterName?: string;
  provinceName?: string;
  startDate?: string;
  endDate?: string;
  campusCityName?: string;
  campusName?: string;
  feedbackName?: string;
  riskStatus?: string;
}

/**
 * Raw row shape returned by sample data query `Visiting_Feedback`
 * from `sample.Service_Hub.Visiting_Feedback`.
 */
export interface BigQueryVisitingFeedbackRow {
  ID?: string | number | null;
  FeedbackID?: string | number | null;
  TicketID?: string | number | null;
  AddedOn?: string | { value?: string } | Date | null;
  Date?: string | { value?: string } | Date | null;
  FeedbackDate?: string | { value?: string } | Date | null;
  VisitingDate?: string | { value?: string } | Date | null;
  CreatedOn?: string | { value?: string } | Date | null;
  Created_On?: string | { value?: string } | Date | null;
  Uploaded_At?: string | { value?: string } | Date | null;
  CampusRemarks?: string | null;
  Remarks?: string | null;
  FeedbackRemarks?: string | null;
  Comments?: string | null;
  Description?: string | null;
  FeedbackName?: string | null;
  FeedbackType?: string | null;
  Feedback_Type?: string | null;
  Category?: string | null;
  RegionCode?: string | null;
  Region_Code?: string | null;
  Region?: string | null;
  ClusterName?: string | null;
  Cluster_Name?: string | null;
  Cluster?: string | null;
  ProvinceName?: string | null;
  Province_Name?: string | null;
  Province?: string | null;
  CampusCityName?: string | null;
  Campus_City_Name?: string | null;
  CityName?: string | null;
  City?: string | null;
  CampusName?: string | null;
  Campus_Name?: string | null;
  Campus?: string | null;
  RiskStatus?: string | null;
  Risk_Status?: string | null;
  RiskLevel?: string | null;
}

export interface ParentFeedbackRecord {
  id: string;
  date: string; // YYYY-MM-DD
  dateLabel: string; // e.g. "Nov 2"
  remarks: string;
  feedbackType: string;
  regionCode: string;
  cluster: string;
  province: string;
  city: string;
  campus: string;
  riskStatus: "Medium" | "Unassigned" | "High" | "Low";
}

export interface DailyFeedbackPoint {
  date: string;
  label: string;
  count: number;
}

export interface FeedbackCountRow {
  name: string;
  count: number;
  sharePct: number;
}

export interface ParentConcernDashboardData {
  meta: {
    mode: "bigquery";
    projectId: string;
    updatedTill: string;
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
    regionCodes: string[];
    clusters: string[];
    provinces: string[];
    cities: string[];
    campuses: string[];
    feedbackTypes: string[];
    riskStatuses: string[];
  };
  kpi: {
    totalFeedback: number;
    previousFeedback: number;
    deltaPct: number;
  };
  dailyTrend: DailyFeedbackPoint[];
  byType: FeedbackCountRow[];
  byProvince: FeedbackCountRow[];
  byCity: FeedbackCountRow[];
  byRiskStatus: FeedbackCountRow[];
  byRegion: FeedbackCountRow[];
  byCluster: FeedbackCountRow[];
  byCampus: FeedbackCountRow[];
  feedbackRows: ParentFeedbackRecord[];
}
