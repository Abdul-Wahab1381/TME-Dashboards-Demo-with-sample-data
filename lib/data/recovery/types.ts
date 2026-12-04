import type { DataNote } from "@/lib/unknown";

export type InvoiceStatus =
  | "Paid In Full"
  | "Open"
  | "Rejected"
  | "Voided"
  | "Unknown";

export interface RecoveryFilterParams {
  campus?: string;
  className?: string;
  subsidiary?: string;
  period?: string;
  studentName?: string;
  applyingTransaction?: string;
  status?: InvoiceStatus | "";
  item?: string;
}

/**
 * Raw row shape returned by Query 1 (`Invoices_Detailed_Data`) from
 * `sample.Invoices_Recovery_Data.Invoices_Detailed_Data`.
 */
export interface BigQueryInvoicesDetailedRow {
  Invoice_Number?: string | number | null;
  InvoiceNumber?: string | number | null;
  Inv_Doc?: string | number | null;
  Document_Number?: string | number | null;
  Admission_Number?: string | number | null;
  Student_Admission_Number?: string | number | null;
  Admission_No?: string | number | null;
  AdmissionNo?: string | number | null;
  Customer_ID?: string | number | null;
  Student_ID?: string | number | null;
  Name?: string | null;
  Student_Name?: string | null;
  Customer_Name?: string | null;
  Subsidiary?: string | null;
  Subsidiary_Name?: string | null;
  BranchCode?: number | string | null;
  Campus?: string | null;
  Campus_Name?: string | null;
  CampusName?: string | null;
  RegionCode?: string | null;
  Region?: string | null;
  Class?: string | null;
  ClassName?: string | null;
  Grade?: string | null;
  Period?: string | { value?: string } | Date | null;
  Posting_Period?: string | null;
  Inv_Creation_Date?: string | { value?: string } | Date | null;
  Invoice_Date?: string | { value?: string } | Date | null;
  Date?: string | { value?: string } | Date | null;
  Applying_Transaction?: string | null;
  ApplyingTransaction?: string | null;
  Status?: string | null;
  Inv_Status?: string | null;
  Invoice_Status?: string | null;
  Item?: string | null;
  Item_Name?: string | null;
  Fee_Item?: string | null;
  Amount?: number | string | null;
  Item_Amount?: number | string | null;
  Billed_Amount?: number | string | null;
  Overdue_Balance?: number | string | null;
  Recovered_Amount?: number | string | null;
  Amount_Paid?: number | string | null;
  Applying_Transaction_Amount?: number | string | null;
  Outstanding_Amount?: number | string | null;
  Amount_Remaining?: number | string | null;
  Voided_Amount?: number | string | null;
  Fine_Amount?: number | string | null;
  GoogleAccounts?: string | null;
}

/**
 * Raw row shape returned by Query 2 (`Invoices_Detailed_Old_Structure_Data`) from
 * `sample.Invoices_Recovery_Data.Invoices_Detailed_Old_Structure_Data`.
 */
export interface BigQueryInvoicesOldStructureRow
  extends BigQueryInvoicesDetailedRow {
  Campus_Branch_Code?: string | number | null;
}

export interface RecoveryInvoiceRecord {
  invoiceNumber: string;
  admissionNo: string;
  name: string;
  subsidiary: string;
  region: string;
  campus: string;
  branchCode?: string;
  className: string;
  period: string; // e.g., "Jan 2025", "Feb 2025", ...
  periodSort: number;
  applyingTransaction: string;
  status: InvoiceStatus;
  item: string;
  billedAmount: number;
  recoveredAmount: number;
  outstandingAmount: number;
  voidedAmount: number;
  fineAmount: number;
  googleAccounts?: string;
}

export interface RecoveryMonthlyAmountPoint {
  period: string;
  billedAmount: number;
  recoveryAmount: number;
  outstandingAmount: number;
}

export interface RecoveryMonthlyInvoiceCountPoint {
  period: string;
  Invoice_Number: number;
  paidInFull: number;
  openInvoices: number;
  rejectedInvoices: number;
  voidedInvoices: number;
}

export interface RecoveryStatusDistributionItem {
  name: string;
  value: number;
  count: number;
}

export interface RecoveryCampusRegionRow {
  campus: string;
  region: string;
  label: string;
  Recovered: number;
  Outstanding: number;
  Voided: number;
}

export interface RecoveryClassRow {
  className: string;
  recovered: number;
  outstanding: number;
  totalBilled: number;
  recoveryRatePct: number;
}

export interface RecoveryFineByCampusRow {
  campus: string;
  region: string;
  label: string;
  fineAmount: number;
}

export interface RecoveryStudentSummaryRow {
  admissionNo: string;
  name: string;
  subsidiary: string;
  campus: string;
  className: string;
  status: InvoiceStatus;
  amount: number;
  recoveredAmount: number;
  outstandingAmount: number;
  item: string;
  period: string;
  applyingTransaction: string;
}

export interface RecoveryDashboardData {
  meta: {
    mode: "bigquery";
    projectId: string;
    updatedTill: string;
    scopeNote: string;
    refreshedAt: string;
    refreshRule: string;
    /** Data-quality notes shown on the page (e.g. rows with Unknown region). */
    notes?: DataNote[];
    error?: string;
  };
  filterOptions: {
    campuses: string[];
    classes: string[];
    subsidiaries: string[];
    periods: string[];
    names: string[];
    applyingTransactions: string[];
    statuses: InvoiceStatus[];
    items: string[];
  };
  kpis: {
    totalInvoices: number;
    billedAmount: number;
    totalRecoveredAmount: number;
    recoveredPercentage: number;
    outstandingAmount: number;
    amountVoided: number;
    totalPaidInvoices: number;
  };
  prevKpis?: {
    label: string;
    currentInvoices?: number;
    currentBilled?: number;
    currentRecovered?: number;
    currentRecoveredPct?: number;
    currentOutstanding?: number;
    currentVoided?: number;
    currentPaidInvoices?: number;
    totalInvoices: number;
    billedAmount: number;
    totalRecoveredAmount: number;
    recoveredPercentage: number;
    outstandingAmount: number;
    amountVoided: number;
    totalPaidInvoices: number;
  };
  monthlyAmountTrend: RecoveryMonthlyAmountPoint[];
  monthlyInvoiceTrend: RecoveryMonthlyInvoiceCountPoint[];
  statusAmountDistribution: RecoveryStatusDistributionItem[];
  campusRegionRecovery: RecoveryCampusRegionRow[];
  classRecoveryTable: {
    rows: RecoveryClassRow[];
    grandTotal: {
      recovered: number;
      outstanding: number;
      totalBilled: number;
      recoveryRatePct: number;
    };
  };
  fineByRegionCampus: RecoveryFineByCampusRow[];
  studentSummaryRows: RecoveryStudentSummaryRow[];
}
