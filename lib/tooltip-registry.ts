export interface TooltipMeta {
  whatItShows: string;
  howCalculated: string;
}

/**
 * Plain-English business explanations for every KPI scorecard, chart card,
 * table, and executive brief across all 17 NSE BI Hub dashboards.
 */
const EXACT_TOOLTIPS: Record<string, TooltipMeta> = {
  // --- Central Hub (/hub & /) ---
  "Total Dashboards": {
    whatItShows:
      "Total number of executive dashboards available across Student, Employee, Finance, and Head Office areas.",
    howCalculated:
      "Count of all dashboard views cataloged in the NSE BI Hub.",
  },
  "Live Now": {
    whatItShows:
      "Number of dashboards actively connected to live school and operational records for interactive analysis.",
    howCalculated:
      "Count of published dashboards with active daily data updates.",
  },
  Areas: {
    whatItShows:
      "Main management domains organizing the dashboards: Student, Employee, Finance, and Head Office.",
    howCalculated:
      "Count of distinct operational areas in the dashboard catalog.",
  },
  "Daily Refresh": {
    whatItShows:
      "How often dashboard numbers are refreshed from the school and finance systems.",
    howCalculated:
      "Updated automatically twice every day (every 12 hours).",
  },

  // --- Hub Dashboard Catalog Cards ---
  Admissions: {
    whatItShows:
      "New student admissions, campus target achievement, and total enrolled student strength for the academic year.",
    howCalculated:
      "Compares confirmed new admissions against annual campus targets and prior-year intake.",
  },
  Footfall: {
    whatItShows:
      "Daily parent and visitor walk-ins across campuses by weekday, city, province, and visit purpose.",
    howCalculated:
      "Sum of recorded visitor counts logged by campus front desks over the selected dates.",
  },
  "Daily Registration": {
    whatItShows:
      "Front-desk admission inquiry funnel from phone calls and walk-ins to campus tours, bills generated, and paid admissions.",
    howCalculated:
      "Combines daily campus registration logs with confirmed paid admissions for the selected month.",
  },
  "Presence & Inactivity": {
    whatItShows:
      "Daily student attendance rates and early-warning tracking of students absent for 3 or more consecutive school days.",
    howCalculated:
      "Percentage of marked students present each day and count of consecutive school days missed.",
  },
  "Transfer In & Out": {
    whatItShows:
      "Student transfers moving into or out of NSE campuses and brands, showing net student gain or loss.",
    howCalculated:
      "Incoming student transfers minus outgoing transfers for each brand, region, city, and campus.",
  },
  "Passed Students": {
    whatItShows:
      "Total graduated and passed-out students, average years spent at NSE before graduation, and campus rankings.",
    howCalculated:
      "Count of completed student graduations and average years between admission date and pass-out date.",
  },
  "Parent Concern": {
    whatItShows:
      "Parent visiting feedback and concern cases categorized by issue type, risk priority, and campus.",
    howCalculated:
      "Count of logged parent feedback cases in the selected date window compared against the prior period.",
  },
  "Children Benefit": {
    whatItShows:
      "Staff children studying on 100%, 50%, or 25% tuition fee waivers across NSE brands and campuses.",
    howCalculated:
      "Count of enrolled staff children and participating employees grouped by discount tier and branch.",
  },
  "Employee Attendance": {
    whatItShows:
      "Monthly and daily staff attendance rates, punctuality, leave days, and repeat absences across campuses.",
    howCalculated:
      "Present staff-days divided by total working days scheduled for active staff in the selected month.",
  },
  "Employee Qualification": {
    whatItShows:
      "Highest academic qualification held by active faculty and staff across regions, branches, and universities.",
    howCalculated:
      "Takes each employee's highest recorded degree and calculates the share holding Bachelor, Masters, or Doctorate degrees.",
  },
  "Employee Salary Dashboard": {
    whatItShows:
      "Monthly gross payroll, statutory and benefit deductions, net take-home pay, and headcount cost trends.",
    howCalculated:
      "Total gross salary minus tax, provident fund, and health insurance deductions for the selected pay period.",
  },
  "Service Hub Tickets": {
    whatItShows:
      "Internal support requests raised by campuses, resolution rates, departmental turnaround time, and overdue backlog.",
    howCalculated:
      "Compares resolved tickets against total requests raised and measures average days taken to close tickets.",
  },
  Turnover: {
    whatItShows:
      "Monthly active staff headcount, newly hired joiners, resignations and terminations, and staff attrition rate.",
    howCalculated:
      "Monthly staff exits divided by active employee headcount, alongside net staff movement (joiners minus leavers).",
  },
  "NSE Recovery Dashboard": {
    whatItShows:
      "Tuition fee billing, collected recovery amount, collection percentage, unpaid receivables, and voided invoices.",
    howCalculated:
      "Collected fee amount divided by gross collectible billed amount (before concessions, excluding voided invoices).",
  },
  "Open Invoices": {
    whatItShows:
      "Unpaid student fee invoices, collection rate by campus, fee concessions granted, and late fee charges.",
    howCalculated:
      "Rolls up invoice line items to compare paid-in-full fee value against open unpaid balances for the selected fee month.",
  },
  "NSE Dashboards One-Pager": {
    whatItShows:
      "Single-page executive summary combining Footfall, Daily Registers, Campus Targets, Admissions, Withdrawals, and Net Growth.",
    howCalculated:
      "Compares each headline metric in the selected date window against the immediately preceding period of equal length.",
  },
  "BI Data Driven Decisions": {
    whatItShows:
      "Executive and campus leadership adoption of the BI dashboards, tracking active viewers, views, downloads, and access roles.",
    howCalculated:
      "Percentage of licensed users who opened at least one dashboard during the selected lookback period.",
  },

  // --- Executive Briefs (All 17 Dashboards) ---
  "Admissions Executive Brief — 2-Minute Summary": {
    whatItShows:
      "Quick management summary of new admission growth, current enrolled student strength, and campuses lagging behind target.",
    howCalculated:
      "Compares current academic year admissions to last year, checks percentage of target achieved, and highlights top SOS outflow.",
  },
  "Daily Registration Executive Brief — 2-Minute Summary": {
    whatItShows:
      "Quick summary of how effectively front-desk walk-ins and tours convert into paid admissions and campus target achievement.",
    howCalculated:
      "Walk-in to paid admission conversion rate and share of annual target seats achieved in the selected month.",
  },
  "Student Presence & Inactivity Executive Brief — 2-Minute Summary": {
    whatItShows:
      "Snapshot of daily student attendance and the watchlist of students absent for 3+ and 11+ consecutive school days.",
    howCalculated:
      "Compares latest school-day attendance against the 30-day average and counts students with ongoing multi-day absence streaks.",
  },
  "Staff Attendance Executive Brief — 2-Minute Summary": {
    whatItShows:
      "Management summary of monthly staff presence, late arrivals, leave volume, and employees with 6 or more absent days.",
    howCalculated:
      "Present days divided by scheduled working days for active staff, plus counts of late check-ins and repeat absences.",
  },
  "Staff Qualification Executive Brief — 2-Minute Summary": {
    whatItShows:
      "Summary of faculty degree credentials, postgraduate share by branch, and incomplete HR education records needing follow-up.",
    howCalculated:
      "Percentage of staff with Bachelor or Masters+ degrees based on each employee's highest qualification record.",
  },
  "Service Hub Executive Brief — 2-Minute Summary": {
    whatItShows:
      "Overview of support ticket resolution rate, busiest support departments, and tickets waiting more than 30 days.",
    howCalculated:
      "Resolved tickets as a share of total requests, average days to close, and count of pending tickets past 30 days.",
  },
  "Open Invoices Executive Brief — 2-Minute Summary": {
    whatItShows:
      "Summary of tuition fee collection rate, total unpaid invoice value, and fee concessions granted across campuses.",
    howCalculated:
      "Paid fee amount divided by collectible billed amount (paid plus open), alongside open unpaid balance and discounts.",
  },
  "BI Adoption Executive Brief — 2-Minute Summary": {
    whatItShows:
      "Summary of how actively licensed leaders use the BI dashboards, which reports are viewed most, and inactive accounts.",
    howCalculated:
      "Share of users with access who viewed at least one dashboard in the selected period, plus total views and downloads.",
  },
  "Executive Management Summary — 2-Minute Network Pulse": {
    whatItShows:
      "Three-column executive summary covering period performance, current network standing, and areas needing immediate attention.",
    howCalculated:
      "Compares admissions, footfall, withdrawals, and net student strength growth in the selected period against the prior period.",
  },

  // --- 1. Admissions (/dashboards/admissions) ---
  "New admissions": {
    whatItShows:
      "Total confirmed new students admitted during the selected academic year (June through May).",
    howCalculated:
      "Count of newly enrolled student admission records dated within the selected academic year.",
  },
  "Target achieved": {
    whatItShows:
      "Percentage of the admission seat target achieved so far across campuses that have an assigned target.",
    howCalculated:
      "Confirmed admissions at targeted campuses divided by their total target seats, expressed as a percentage.",
  },
  "Current strength": {
    whatItShows:
      "Total number of active students currently enrolled across the selected campuses and brands.",
    howCalculated:
      "Count of all currently enrolled students on the latest daily strength roster (includes returning and new students).",
  },
  "Net growth": {
    whatItShows:
      "Net increase or decrease in student enrollment during the selected academic year.",
    howCalculated:
      "New admissions plus incoming transfers, minus student withdrawals (SOS) and outgoing transfers.",
  },
  "Seats filled (campuses with capacity data)": {
    whatItShows:
      "How full our campuses are relative to their physical building capacity.",
    howCalculated:
      "Current enrolled student strength divided by total seat capacity across campuses that have a recorded capacity figure.",
  },
  Suspended: {
    whatItShows:
      "Number of students placed on suspension during the selected academic year.",
    howCalculated:
      "Count of student suspension records dated within the selected academic year.",
  },
  "Admissions per month": {
    whatItShows:
      "Month-by-month comparison of new student admissions this academic year against the same months last year.",
    howCalculated:
      "Monthly count of confirmed new admissions from June to May compared with the prior academic year.",
  },
  "What this means": {
    whatItShows:
      "Plain-language takeaways highlighting the biggest trends, anomalies, and priority actions in this section.",
    howCalculated:
      "Summarizes the key percentage changes, top-performing campuses, and data quality checks from the adjacent chart.",
  },
  "Target achievement": {
    whatItShows:
      "Ranking of campuses by the percentage of their annual admission target achieved so far.",
    howCalculated:
      "Each campus's confirmed admissions divided by its assigned target for the selected academic year.",
  },
  "Key points & campuses needing support": {
    whatItShows:
      "Summary of overall target achievement and the watchlist of campuses currently below 70% of their admission target.",
    howCalculated:
      "Identifies targeted campuses where confirmed admissions are under 70% of their annual seat goal.",
  },
  "Students who left per month": {
    whatItShows:
      "Monthly trend of student withdrawals (Struck Off Strength / SOS) across the selected academic year.",
    howCalculated:
      "Count of students who left school each month from June through May.",
  },
  "Movement this year": {
    whatItShows:
      "Side-by-side comparison of student inflows (new admissions and transfers in) against outflows (SOS withdrawals and transfers out).",
    howCalculated:
      "Totals for new admissions, incoming transfers, SOS withdrawals, and outgoing transfers in the selected academic year.",
  },
  "Admission source": {
    whatItShows:
      "Which inquiry and marketing channels (such as walk-ins, referrals, or social media) bring in the most new students.",
    howCalculated:
      "Count of confirmed admissions grouped by recorded acquisition source (excluding records where source was left blank).",
  },
  "Admissions by school level": {
    whatItShows:
      "Share of new admissions across academic schooling levels (Early Years, Primary, Middle, Matric/O-Level, College).",
    howCalculated:
      "Confirmed admissions grouped by academic tier as a share of total admissions.",
  },
  "Students at month end": {
    whatItShows:
      "Trend of total enrolled student strength at the end of each month over the last 12 months.",
    howCalculated:
      "Total active students on the final daily roster of each calendar month.",
  },
  "Current strength by level": {
    whatItShows:
      "Distribution of all currently enrolled students across academic schooling levels.",
    howCalculated:
      "Count of active enrolled students grouped by academic tier.",
  },
  "Campus scorecard": {
    whatItShows:
      "Complete campus-by-campus performance table covering current strength, capacity, admissions, target %, withdrawals, and net growth.",
    howCalculated:
      "Combines each campus's latest student strength, building capacity, annual admissions, target seats, SOS exits, and transfers.",
  },

  // --- 2. Daily Registration (/dashboards/daily-registration) ---
  "Paid admissions": {
    whatItShows:
      "Total new students who completed fee payment and confirmed admission during the selected month.",
    howCalculated:
      "Count of confirmed admission records in the central admissions system for the selected month.",
  },
  "Walk-ins": {
    whatItShows:
      "Number of prospective parents and families who visited a campus in person during the selected month.",
    howCalculated:
      "Sum of daily walk-in counts submitted by campus front desks for the selected month.",
  },
  "Campus tours": {
    whatItShows:
      "Number of visiting families who were given a guided tour of the campus facilities.",
    howCalculated:
      "Sum of campus tour counts logged in the daily registration reports for the selected month.",
  },
  Assessments: {
    whatItShows:
      "Number of prospective students who sat for an admission entry test or assessment.",
    howCalculated:
      "Sum of student assessments recorded by campuses during the selected month.",
  },
  "Students who left": {
    whatItShows:
      "Number of students who withdrew from school (SOS) during the selected month.",
    howCalculated:
      "Count of confirmed SOS withdrawal records in the central system for the selected month, with outgoing transfers noted.",
  },
  "Admission journey": {
    whatItShows:
      "Step-by-step admissions funnel from initial phone calls and appointments to walk-ins, tours, assessments, bills, and paid admissions.",
    howCalculated:
      "Totals for each inquiry stage reported by campuses, paired with confirmed paid admissions from the central system.",
  },
  "Month by month": {
    whatItShows:
      "Monthly comparison between front-desk walk-in volume and confirmed paid admissions.",
    howCalculated:
      "Total monthly walk-ins reported by campuses compared side-by-side with confirmed monthly admissions.",
  },
  "Top campuses by paid admissions": {
    whatItShows:
      "Campuses ranked by the highest number of confirmed paid admissions in the selected month.",
    howCalculated:
      "Count of confirmed paid admissions per campus for the selected month, alongside their walk-in and tour counts.",
  },
  "Walk-in to paid conversion": {
    whatItShows:
      "Percentage of walk-in families that converted into confirmed paid admissions at campuses with at least 10 walk-ins.",
    howCalculated:
      "Confirmed paid admissions divided by total walk-ins in the selected month, expressed as a percentage.",
  },
  "Target achieved by campus": {
    whatItShows:
      "Percentage of admission target achieved by each campus based on its most recent daily registration report.",
    howCalculated:
      "Reported target seats achieved divided by total target seats (achieved plus remaining) on each campus's latest submission.",
  },
  "Key points & largest remaining target gaps": {
    whatItShows:
      "Summary of network target progress and the campuses with the largest number of unfilled target seats.",
    howCalculated:
      "Lists campuses below 70% of their target ranked by remaining seats left to fill.",
  },

  // --- 3. Student Presence & Inactivity (/dashboards/student-presence) ---
  "Inactive students": {
    whatItShows:
      "Number of enrolled students who have missed 3 or more consecutive school days without returning.",
    howCalculated:
      "Count of students with an active consecutive absence streak of 3 or more school days in the last 30 days.",
  },
  "Present yesterday": {
    whatItShows:
      "Percentage of marked students who attended school on the most recent recorded school day.",
    howCalculated:
      "Students marked present divided by total students marked (present plus absent/leave) on the latest school day.",
  },
  "Students marked": {
    whatItShows:
      "Total number of students whose attendance was recorded in the system on the most recent school day.",
    howCalculated:
      "Sum of students marked present, absent, or on leave on the latest recorded school day.",
  },
  "Absent / leave": {
    whatItShows:
      "Number of marked students who were absent or on leave on the most recent recorded school day.",
    howCalculated:
      "Count of students recorded as absent or on leave on the latest school day.",
  },
  "Away 11+ days": {
    whatItShows:
      "Students absent for 11 or more school days in a row who are at high risk of dropping out (SOS).",
    howCalculated:
      "Count of inactive students whose current consecutive absence streak has reached 11 or more school days.",
  },
  "Avg presence (30 days)": {
    whatItShows:
      "Average daily student attendance rate across the last 30 recorded school days.",
    howCalculated:
      "Average of daily percentage attendance rates (present divided by marked students) over the last 30 school days.",
  },
  "Presence rate each day": {
    whatItShows:
      "Daily student attendance percentage over the last 30 school days to spot sudden dips.",
    howCalculated:
      "Percentage of marked students present on each school day over the 30-day window.",
  },
  "Students by days away": {
    whatItShows:
      "Breakdown of currently inactive students by how many consecutive school days they have missed (3–4, 5–6, 7–10, 11–15, 16–20, 21+ days).",
    howCalculated:
      "Groups students with ongoing absence streaks by the length of their consecutive days away.",
  },
  "Branches with most inactive students": {
    whatItShows:
      "Top 10 branches with the highest number of students missing 3 or more consecutive school days.",
    howCalculated:
      "Count of students with an active 3+ day absence streak per branch, noting how many are away 11+ days.",
  },
  "Classes with most inactive students": {
    whatItShows:
      "Top 10 grade levels/classes with the highest number of students missing 3 or more consecutive school days.",
    howCalculated:
      "Count of students with an active 3+ day absence streak grouped by class level.",
  },

  // --- 4. Employee Attendance (/dashboards/employee-attendance) ---
  "Staff in attendance system": {
    whatItShows:
      "Total number of employees marked 'On Job' who had attendance recorded during the selected month.",
    howCalculated:
      "Count of unique employees with working-day attendance records in the selected month across all attendance system entries.",
  },
  "Staff on the HR list": {
    whatItShows:
      "Number of active employees on the official HR payroll roster whose attendance was tracked this month.",
    howCalculated:
      "Count of unique active HR master employees (excluding resigned or terminated staff) with attendance records in the selected month.",
  },
  "Attendance rate": {
    whatItShows:
      "Percentage of scheduled working days on which active staff were present during the selected month.",
    howCalculated:
      "Total present staff-days divided by total working days (present, absent, paid leave, and unpaid leave; holidays excluded).",
  },
  "Absent days": {
    whatItShows:
      "Total number of working days missed without approved leave across active staff in the selected month.",
    howCalculated:
      "Sum of staff-days marked as unexcused Absent during the selected month.",
  },
  "Leave days": {
    whatItShows:
      "Total number of approved paid and unpaid leave days taken by staff in the selected month.",
    howCalculated:
      "Sum of staff-days marked as On Leave or Unpaid Leave during the selected month.",
  },
  "Late arrivals": {
    whatItShows:
      "Total number of times staff arrived past the scheduled check-in time during the selected month.",
    howCalculated:
      "Count of present staff-days flagged as Late, with the percentage of present days shown below.",
  },
  "Left early": {
    whatItShows:
      "Total number of times staff checked out before the end of their scheduled shift.",
    howCalculated:
      "Count of present staff-days flagged as Early Departure during the selected month.",
  },
  "Attendance rate by month": {
    whatItShows:
      "Month-by-month trend of overall staff attendance percentage across the network.",
    howCalculated:
      "Monthly present staff-days divided by monthly scheduled working days.",
  },
  "Lowest attendance campuses": {
    whatItShows:
      "Campuses with 5 or more staff ranked from lowest to highest attendance rate in the selected month.",
    howCalculated:
      "Present staff-days divided by total working days for each campus, sorted with the lowest attendance rate first.",
  },
  "Key points & top attendance campuses": {
    whatItShows:
      "Summary of the lowest and highest attendance campuses along with the top 5 most consistent campuses.",
    howCalculated:
      "Highlights the top and bottom campuses by percentage of working days present in the selected month.",
  },
  "Lowest attendance departments": {
    whatItShows:
      "Departments with 5 or more staff ranked from lowest to highest attendance rate.",
    howCalculated:
      "Present staff-days divided by total working days per department, sorted lowest first.",
  },
  "Attendance by staff type": {
    whatItShows:
      "Comparison of monthly attendance rates across employee contract categories (Permanent, Part Time, Visiting).",
    howCalculated:
      "Percentage of working days present for each staff contract category in the selected month.",
  },
  "Staff by absent days": {
    whatItShows:
      "Distribution of employees by how many working days they were absent in the selected month (No absence, 1–2 days, 3–5 days, 6+ days).",
    howCalculated:
      "Counts how many unexcused absent days each employee had during the month and groups staff into four brackets.",
  },

  // --- Student Strength (/dashboards/student-strength) ---
  "Students now": { whatItShows: "Students enrolled on the latest upload day.", howCalculated: "Count of rows (one per student) in Admission_Data.Strength on its latest upload day, for the selected filters." },
  "Change in 30 days": { whatItShows: "How many students were gained or lost in about 30 days.", howCalculated: "Students on the latest day minus students on the upload from about 30 days before, same filters." },
  "Seats filled (with capacity)": { whatItShows: "How full the campuses are, where a capacity is recorded.", howCalculated: "Students ÷ capacity × 100, only for campuses that have a record in Campus_Strength_Capacity." },
  "Free seats": { whatItShows: "Seats still open at campuses that have a capacity record.", howCalculated: "Sum of capacity minus students, only for campuses below their capacity." },
  "Campuses over capacity": { whatItShows: "Campuses with more students than recorded seats.", howCalculated: "Count of campuses where students are more than CampusCapacity." },
  "Non-confirmed students": { whatItShows: "Students in the strength list whose admission is not confirmed yet.", howCalculated: "Rows with AdmissionStatus = Non-Confirmed on the latest day; they are included in the total, as in Looker." },
  "Students at each month end": { whatItShows: "Enrolled students at the end of every month.", howCalculated: "Students on the last upload of each month; the running month shows its latest day." },
  "Students day by day": { whatItShows: "Enrolled students on each upload day of the last 60 days.", howCalculated: "Count of students per upload day; days without an upload are missing." },
  "Students by brand": { whatItShows: "Current students per brand.", howCalculated: "Students on the latest day grouped by the campus's brand." },
  "Students by region": { whatItShows: "Current students per region.", howCalculated: "Students on the latest day grouped by the campus's region." },
  "Students by province": { whatItShows: "Current students per province.", howCalculated: "Students on the latest day grouped by the campus's province." },
  "Students by level": { whatItShows: "Current students per academic level.", howCalculated: "Students on the latest day grouped by TierName." },
  "Students by class": { whatItShows: "Classes with the most students.", howCalculated: "Students on the latest day grouped by ClassName, highest first." },
  "How full each campus is": { whatItShows: "Seats filled per campus, fullest first.", howCalculated: "Students ÷ capacity × 100 per campus with a capacity record." },
  "Campus strength table": { whatItShows: "Students, 30-day change, capacity and seats filled for every campus.", howCalculated: "Latest day compared with the upload about 30 days before; capacity from Campus_Strength_Capacity." },

  // --- Employee Certification (/dashboards/employee-certification) ---
  "Certified active staff": {
    whatItShows: "Active employees (not resigned or terminated) who have at least one certificate in HRMS.",
    howCalculated: "Count of unique employee IDs with one or more certificates in the latest upload of HRMS.Employees_Certification.",
  },
  "Certified staff": {
    whatItShows: "Employees in the selected status who have at least one certificate in HRMS.",
    howCalculated: "Count of unique employee IDs with one or more certificates in the latest upload of HRMS.Employees_Certification.",
  },
  "Certificates": {
    whatItShows: "Number of certificates recorded for the selected staff.",
    howCalculated: "Certificate rows in the latest upload; rows repeating the same employee, certificate name, awarding body and year count once.",
  },
  "Certificates per staff": {
    whatItShows: "Average number of certificates held by each certified employee.",
    howCalculated: "Certificates ÷ certified staff in the current selection.",
  },
  "NSE in-house trainings": {
    whatItShows: "Certificates from NSE's own programmes such as MFTL, MEYP, PGCC, MIPD and TDC.",
    howCalculated: "Certificates whose name, awarding body or description contains a NSE programme keyword (MFTL, MEYP, PGCC, MIPD, TDC, Millennium, NSE).",
  },
  "Certified in last 3 years": {
    whatItShows: "Staff who earned at least one certificate in the current year or the two years before.",
    howCalculated: "Unique employees with a certificate whose awarding year (a 4-digit year read from the text) is within the last 3 years.",
  },
  "No awarding body": {
    whatItShows: "Share of certificates where HRMS has no awarding body, so the certificate can't be verified.",
    howCalculated: "Certificates with an empty or placeholder awarding body (N/A, NIL, '-') ÷ all certificates × 100.",
  },
  "Certificates by type": {
    whatItShows: "Certificates grouped into types, because names are typed by hand.",
    howCalculated: "Keyword rules on the certificate name, awarding body and description (e.g. MFTL → NSE in-house, MIEE → Microsoft, IELTS → English); the rest is Other.",
  },
  "Top awarding bodies": {
    whatItShows: "Organisations that issued the most certificates, where an awarding body is recorded.",
    howCalculated: "Count of certificates per cleaned awarding body name (e.g. BSS → Beaconhouse School System), top 10.",
  },
  "Certified share by brand": {
    whatItShows: "Share of each brand's active staff who have at least one certificate.",
    howCalculated: "Certified active staff in the brand ÷ active staff of that brand on the HR list (Employees_Strength, latest day) × 100.",
  },
  "Certified staff by campus": {
    whatItShows: "Campuses with the most certified staff.",
    howCalculated: "Unique certified employees per campus (Branch_Name) in the current selection, top 15.",
  },
  "Certificates per year": {
    whatItShows: "How many certificates were earned in each of the last 10 years.",
    howCalculated: "Certificates grouped by the 4-digit year found in the awarding year text; certificates without a readable year are left out.",
  },
  "Who is certified": {
    whatItShows: "Certified staff by gender.",
    howCalculated: "Unique certified employees grouped by the HRMS gender code (1 = Male, 2 = Female, other = Not recorded).",
  },
  "Certificates with an awarding body": {
    whatItShows: "How many certificates have an awarding body recorded versus missing.",
    howCalculated: "Certificates with a non-empty awarding body vs certificates with none, in the current selection.",
  },

  // --- 5. Employee Qualification (/dashboards/employee-qualification) ---
  "Staff with records": {
    whatItShows:
      "Total number of employees matching the active filters who have an education record on file.",
    howCalculated:
      "Count of unique employees in the HR qualification database after removing duplicate entries.",
  },
  "Active staff with records": {
    whatItShows:
      "Number of currently active employees (excluding resigned staff) who have an education record on file.",
    howCalculated:
      "Count of unique active employees with at least one recorded qualification, taking only each person's highest degree.",
  },
  "Masters or higher": {
    whatItShows:
      "Percentage of staff with education records who hold a Masters, MPhil, or Doctorate degree.",
    howCalculated:
      "Employees whose highest qualification is Masters or PhD divided by total staff with qualification records.",
  },
  "Bachelor or higher": {
    whatItShows:
      "Total number of staff whose highest qualification is a Bachelor, Masters, or Doctorate degree.",
    howCalculated:
      "Count of unique employees holding a 16-year Bachelor degree or higher.",
  },
  Doctorates: {
    whatItShows:
      "Number of faculty and leadership staff who hold a doctoral (PhD) degree.",
    howCalculated:
      "Count of unique employees whose highest recorded qualification is a Doctorate.",
  },
  "Education records": {
    whatItShows:
      "Total number of distinct degree and certificate entries stored across the selected staff.",
    howCalculated:
      "Count of all deduplicated qualification records on file (an employee may have multiple degrees recorded).",
  },
  "Missing institute": {
    whatItShows:
      "Percentage of education records where the university or awarding institution name was left blank.",
    howCalculated:
      "Qualification records with no institute name divided by total deduplicated education records.",
  },
  "Staff by highest qualification": {
    whatItShows:
      "Breakdown of employees by their single highest academic qualification level (from Matric/Inter up to Masters and PhD).",
    howCalculated:
      "Assigns each employee to their highest recorded degree tier so every staff member is counted once.",
  },
  "Masters or higher by region": {
    whatItShows:
      "Comparison of regions by the percentage of their staff holding a Masters or Doctorate degree.",
    howCalculated:
      "Staff with a Masters or PhD divided by total staff with qualification records in each region.",
  },
  "Branches (10+ staff)": {
    whatItShows:
      "Branches with at least 10 staff ranked by the percentage of employees holding a Masters or Doctorate degree.",
    howCalculated:
      "Masters and PhD holders divided by total staff with records at each branch (minimum 10 staff).",
  },
  "Top 10 universities": {
    whatItShows:
      "The 10 universities that educated the largest number of our graduate and postgraduate staff.",
    howCalculated:
      "Count of staff with a Bachelor degree or higher grouped by their normalized university name.",
  },
  "Top 10 degrees": {
    whatItShows:
      "The 10 most common degree titles held by staff as their highest qualification.",
    howCalculated:
      "Count of employees grouped by the title of their highest recorded degree (e.g., B.Ed, MA, MBA, MSc).",
  },
  "When staff finished their degree": {
    whatItShows:
      "Distribution of staff by the decade in which they completed their highest degree.",
    howCalculated:
      "Groups employees by graduation decade using records with a valid completion year.",
  },
  "Missing or wrong data": {
    whatItShows:
      "Audit of HR data completeness showing how many education records are complete versus missing a degree title.",
    howCalculated:
      "Compares complete education records against entries missing a degree name, institute name, or valid graduation year.",
  },

  // --- 6. Service Hub Tickets (/dashboards/service-hub) ---
  "Pending tickets": {
    whatItShows:
      "Total support requests that are still waiting to be resolved (Open, In progress, or On hold).",
    howCalculated:
      "Total tickets raised minus tickets marked Completed or Closed.",
  },
  Resolved: {
    whatItShows:
      "Percentage of all raised support tickets that have been successfully completed or closed.",
    howCalculated:
      "Completed and closed tickets divided by total tickets raised across the selected filters.",
  },
  "All tickets": {
    whatItShows:
      "Total number of support requests raised across the selected region, department, campus, and status filters.",
    howCalculated:
      "Count of unique support tickets in the latest Service Hub status snapshot.",
  },
  Open: {
    whatItShows:
      "Support tickets that have been submitted but not yet picked up or assigned to a handler.",
    howCalculated:
      "Count of tickets currently in Open status (excluding In progress, On hold, and Resolved).",
  },
  "In progress": {
    whatItShows:
      "Support tickets currently assigned to a department team member and actively being worked on.",
    howCalculated:
      "Count of tickets with status Assigned-Inprocess or Re-Assigned-Inprocess.",
  },
  "Overdue (red flag)": {
    whatItShows:
      "Pending support tickets that have breached their target service resolution time and are flagged as overdue.",
    howCalculated:
      "Count of unresolved tickets carrying an active Red Flag SLA breach status.",
  },
  "Raised vs resolved": {
    whatItShows:
      "Monthly comparison of how many support tickets were raised versus how many were resolved.",
    howCalculated:
      "Monthly count of tickets created compared with tickets closed in the selected period window.",
  },
  "Ticket status": {
    whatItShows:
      "Current breakdown of all tickets across Resolved, Open, In progress, and On hold states.",
    howCalculated:
      "Share of total tickets in each resolution status.",
  },
  "Pending tickets by department": {
    whatItShows:
      "Ranking of head-office support departments by their current backlog of unresolved tickets.",
    howCalculated:
      "Count of pending (unresolved) tickets assigned to each department.",
  },
  "Average days to close": {
    whatItShows:
      "Average turnaround time (in days) taken by each department to resolve completed tickets.",
    howCalculated:
      "Average turnaround days across resolved tickets for each support department.",
  },
  "Top categories": {
    whatItShows:
      "The 10 most frequent types of support issues requested by campuses.",
    howCalculated:
      "Count of tickets grouped by issue category, with pending counts shown on hover.",
  },
  "Campuses with most pending tickets": {
    whatItShows:
      "The 10 campuses with the largest number of unresolved support tickets waiting for completion.",
    howCalculated:
      "Count of unresolved tickets per campus, sorted from highest backlog to lowest.",
  },
  "Pending tickets by age": {
    whatItShows:
      "How long unresolved tickets have been waiting (0–7 days, 8–30 days, 31–90 days, or 90+ days) as of the latest ticket date.",
    howCalculated:
      "Days elapsed between each pending ticket's creation date and the latest ticket date in the dataset.",
  },
  "Oldest pending tickets": {
    whatItShows:
      "List of the 60 longest-waiting unresolved tickets showing request number, campus, department, category, status, and days waiting.",
    howCalculated:
      "Unresolved tickets sorted by longest waiting time (in days) as of the latest ticket record.",
  },

  // --- 7. Open Invoices (/dashboards/open-invoices) ---
  "Open invoices": {
    whatItShows:
      "Number of student fee invoices that remain unpaid in the selected fee month, brand, and campus.",
    howCalculated:
      "Count of rolled-up student fee invoices currently in Open status.",
  },
  Collected: {
    whatItShows:
      "Percentage of net collectible tuition fee value that has been paid in full so far.",
    howCalculated:
      "Paid-in-full invoice amount divided by total collectible fee amount (paid-in-full plus open unpaid amount).",
  },
  "All invoices": {
    whatItShows:
      "Total number of student fee invoices issued across all statuses in the current selection.",
    howCalculated:
      "Count of unique student fee invoices after rolling up individual fee, discount, and late-fee line items.",
  },
  "Open amount (Rs M)": {
    whatItShows:
      "Total unpaid tuition and fee balance (in Rs millions) still to be collected on open invoices.",
    howCalculated:
      "Sum of net billed amounts across all invoices currently in Open status, divided by one million.",
  },
  "Concessions (Rs M)": {
    whatItShows:
      "Total fee discounts and concessions (such as sibling, staff, or merit waivers) granted in the selected period, in Rs millions.",
    howCalculated:
      "Sum of negative concession line items applied on invoices in the selection, divided by one million.",
  },
  Voided: {
    whatItShows:
      "Number of issued fee invoices that were cancelled or voided and excluded from collections.",
    howCalculated:
      "Count of unique fee invoices marked with Voided status.",
  },
  "Fee by month": {
    whatItShows:
      "Month-by-month comparison of collected fee value versus unpaid open fee value (in Rs millions).",
    howCalculated:
      "Total paid-in-full invoice amount compared against open invoice amount for each billing month.",
  },
  "Invoice status": {
    whatItShows:
      "Breakdown of invoice counts across Paid In Full, Open, Voided, Pending Approval, and Rejected statuses.",
    howCalculated:
      "Count and share of total invoices in each billing status.",
  },
  "Most open fee": {
    whatItShows:
      "Campuses ranked by the largest unpaid tuition fee balance (in Rs millions).",
    howCalculated:
      "Sum of unpaid open invoice amounts per campus, with open invoice count and collection rate shown on hover.",
  },
  "Lowest collection rate": {
    whatItShows:
      "Campuses with at least 20 open invoices ranked from lowest to highest fee collection percentage.",
    howCalculated:
      "Paid fee amount divided by collectible fee amount (paid plus open) for campuses with 20 or more open invoices.",
  },
  "Open invoices by class": {
    whatItShows:
      "Top 10 classes/grade levels with the highest number of unpaid open fee invoices.",
    howCalculated:
      "Count of open unpaid invoices grouped by student class level.",
  },
  "Concessions given": {
    whatItShows:
      "Top fee discount categories ranked by total concession value granted (in Rs millions).",
    howCalculated:
      "Total discount value grouped by concession type (after combining percentage tiers of the same discount).",
  },

  // --- 8. BI Usage (/dashboards/bi-usage) ---
  "Active viewers": {
    whatItShows:
      "Number of distinct licensed users who opened at least one BI dashboard during the selected lookback period.",
    howCalculated:
      "Count of unique authorized users with at least one report view event in the last N days.",
  },
  Adoption: {
    whatItShows:
      "Percentage of people with dashboard access who actually opened a dashboard during the selected period.",
    howCalculated:
      "Active viewers divided by total users who have been granted dashboard access.",
  },
  "People with access": {
    whatItShows:
      "Total number of distinct employees and leaders who hold permission to open the selected BI dashboards.",
    howCalculated:
      "Count of unique user accounts in the dashboard access permission list.",
  },
  "Dashboard views": {
    whatItShows:
      "Total number of times BI dashboards were opened and viewed during the selected period.",
    howCalculated:
      "Count of all dashboard view events logged over the last N days.",
  },
  Downloads: {
    whatItShows:
      "Number of times users exported or downloaded data or PDFs from a dashboard during the selected period.",
    howCalculated:
      "Count of report download events logged over the last N days.",
  },
  Edits: {
    whatItShows:
      "Number of configuration or layout edits made to BI reports during the selected period.",
    howCalculated:
      "Count of report edit events logged over the last N days.",
  },
  "Views per week": {
    whatItShows:
      "Weekly trend of total dashboard opens across the selected lookback window.",
    howCalculated:
      "Count of dashboard view events grouped by calendar week (starting Monday).",
  },
  "Access vs active use": {
    whatItShows:
      "Compares how many people actually opened each dashboard against how many people have permission to access it.",
    howCalculated:
      "Count of unique active viewers per dashboard in the selected period, with total licensed users shown on hover.",
  },
  "Access by role": {
    whatItShows:
      "Breakdown of authorized users by their permission level (Viewer, Editor, or Owner).",
    howCalculated:
      "Count of unique user accounts grouped by assigned access role.",
  },
  "Actions other than viewing": {
    whatItShows:
      "Audit of administrative and export actions such as downloading reports, editing layouts, or changing user permissions.",
    howCalculated:
      "Count of non-view audit events grouped by action type over the selected period.",
  },
  "Key points & top viewed dashboards": {
    whatItShows:
      "Summary of downloads, permission changes, inactive users, and the top 5 most viewed dashboards.",
    howCalculated:
      "Highlights key governance totals and ranks the top 5 dashboards by total view count in the selected period.",
  },

  // --- 9. Children Benefit (/dashboards/children-benefit) ---
  "Children on benefit": {
    whatItShows:
      "Total enrolled staff children currently studying on an institutional tuition fee waiver or discount.",
    howCalculated:
      "Count of active staff-child fee benefit enrollments on the latest HR roster.",
  },
  "Fully free (100%)": {
    whatItShows:
      "Percentage of staff children on benefit who receive a full 100% tuition fee waiver.",
    howCalculated:
      "Children on a 100% fee waiver divided by all children enrolled under the staff fee benefit policy.",
  },
  "Staff using benefit": {
    whatItShows:
      "Number of unique NSE employees who have at least one child enrolled under the staff fee benefit policy.",
    howCalculated:
      "Count of distinct employees linked to one or more children on tuition fee benefit.",
  },
  "Children per staff": {
    whatItShows:
      "Average number of benefit-enrolled children per participating staff member.",
    howCalculated:
      "Total children on benefit divided by unique participating employees.",
  },
  "Half fee (50%)": {
    whatItShows:
      "Share of benefit children enrolled on a 50% tuition fee discount tier.",
    howCalculated:
      "Children on a 50% fee discount divided by all children on the staff fee benefit policy.",
  },
  "Quarter off (25%)": {
    whatItShows:
      "Share of benefit children enrolled on a 25% tuition fee discount tier.",
    howCalculated:
      "Children on a 25% fee discount divided by all children on the staff fee benefit policy.",
  },
  "Children added each year": {
    whatItShows:
      "Annual trend of new staff children enrolled into the fee benefit program by year of admission.",
    howCalculated:
      "Count of benefit children grouped by their year of admission (2021–2026).",
  },
  "Children by discount": {
    whatItShows:
      "Proportion of benefit children split across 100% waiver, 50% discount, and 25% discount levels.",
    howCalculated:
      "Count and share of enrolled staff children in each discount tier.",
  },
  "Children by academic tier": {
    whatItShows:
      "Distribution of staff benefit children across NSE academic schooling tiers.",
    howCalculated:
      "Count of benefit children grouped by academic schooling level.",
  },
  "Busiest branches": {
    whatItShows:
      "Top 8 campuses hosting the highest number of staff benefit children, split by Active, SOS, and Suspended status.",
    howCalculated:
      "Count of staff benefit children per branch and enrollment status, ranked highest first.",
  },
  "Children by school brand": {
    whatItShows:
      "Comparison of staff benefit enrollment volume across NSE institutional brands.",
    howCalculated:
      "Count of benefit children grouped by school brand (RMS, FWS, TMS, AOP, TMUC, MITE).",
  },
  "Enrollment status": {
    whatItShows:
      "Current enrollment status breakdown of benefit children (Active studying vs. SOS vs. Suspended).",
    howCalculated:
      "Count and percentage share of benefit children in each enrollment status.",
  },
  "Status by region": {
    whatItShows:
      "Regional comparison of Active vs. SOS benefit children across North (NR), Central (CR), South (SR), and KPK (KR).",
    howCalculated:
      "Active and withdrawn (SOS) benefit children counted separately for each region.",
  },
  "Children by department": {
    whatItShows:
      "Top 8 departments ranked by total staff children on benefit and distinct participating employees.",
    howCalculated:
      "Count of benefit children and unique parent employees grouped by staff department.",
  },
  "Employees with most children on benefit": {
    whatItShows:
      "Top 10 employees with the highest number of children enrolled under the tuition benefit policy.",
    howCalculated:
      "Employees ranked by number of enrolled benefit children and their discount breakdown.",
  },
  "Benefit records": {
    whatItShows:
      "Anonymized record-level table of staff children benefit enrollments (child names omitted for privacy).",
    howCalculated:
      "Lists individual benefit enrollments showing employee ID, name, department, branch, brand, tier, discount %, and status.",
  },

  // --- 10. NSE Dashboards One-Pager (/one-pager) ---
  "1 · Footfall": {
    whatItShows:
      "Consolidated campus visitor volume broken down by visit purpose and compared against the prior equivalent period.",
    howCalculated:
      "Total recorded visitors by visit category, with percentage change versus the preceding period of equal length.",
  },
  "2 · Daily Registers": {
    whatItShows:
      "Six admission funnel stage counters (Walk-ins, Tours, Appointments, Paid, Billed, Closed) plus campus target achievement.",
    howCalculated:
      "Sums daily front-desk registration counts for the selected dates and shows each campus's latest target progress.",
  },
  "3 · Campus Targets & Achievements": {
    whatItShows:
      "Visual comparison of period admission targets against achieved admissions across campuses.",
    howCalculated:
      "Compares each campus's total target seats (achieved plus remaining) against seats achieved so far.",
  },
  "4 · Admissions": {
    whatItShows:
      "Confirmed student admissions segmented by acquisition source with period-over-period percentage change.",
    howCalculated:
      "Count of confirmed admissions in the selected date range grouped by inquiry source versus the prior window.",
  },
  "5 · Withdrawals (SOS)": {
    whatItShows:
      "Student exits (Struck Off Strength) segmented by academic tier code compared against the previous period.",
    howCalculated:
      "Count of student withdrawals in the selected date window grouped by academic tier versus the prior period.",
  },
  "6 · Net Growth, Strength & Growth %": {
    whatItShows:
      "Opening vs. closing network student strength, net student growth, and net strength growth percentage.",
    howCalculated:
      "Net Growth = Confirmed Admissions minus Withdrawals (SOS); Growth % = Net Growth divided by Opening Strength.",
  },
  "Total Footfall": {
    whatItShows:
      "Total campus visitors recorded during the selected date range vs. the prior equivalent period.",
    howCalculated:
      "Sum of recorded visitor counts across all campuses in the selected date window.",
  },
  "Total Admissions": {
    whatItShows:
      "Total confirmed student admissions during the selected date window vs. the prior period.",
    howCalculated:
      "Count of new student admissions dated within the selected date range.",
  },
  "Total Withdrawals": {
    whatItShows:
      "Total student withdrawals (SOS) recorded during the selected date window vs. the prior period.",
    howCalculated:
      "Count of student withdrawals (SOS) dated within the selected date range.",
  },
  "Net Student Growth": {
    whatItShows:
      "Net student enrollment gain or loss over the selected period compared with the prior period.",
    howCalculated:
      "Total confirmed admissions minus total student withdrawals (SOS) in the selected date range.",
  },
  "Net Strength Growth %": {
    whatItShows:
      "Percentage expansion or contraction of network student strength relative to opening strength.",
    howCalculated:
      "Net student growth (Admissions minus Withdrawals) divided by opening student strength, expressed as a percentage.",
  },

  // --- 11. NSE Footfall Dashboard (/footfall) ---
  "No. of Visitors by Days": {
    whatItShows:
      "Daily fluctuation in campus visitor footfall across the active date range.",
    howCalculated:
      "Sum of recorded visitors logged across all matching campuses for each calendar date.",
  },
  "Total No. of Visitors": {
    whatItShows:
      "Cumulative count of walk-in and scheduled visitors across all selected campuses and visit categories.",
    howCalculated:
      "Sum of all recorded visitor counts within the selected date range and geographic filters.",
  },
  "Avg Visitors per Day": {
    whatItShows:
      "Average daily visitor traffic across active operating days in the selected window.",
    howCalculated:
      "Total recorded visitors divided by the number of active days with visitor logs in the selected range.",
  },
  "Visit Type with Most Visitors": {
    whatItShows:
      "The visitor inquiry category generating the highest cumulative footfall volume.",
    howCalculated:
      "Visit category with the largest total visitor count in the selected period.",
  },
  "Campus with Most Visitors": {
    whatItShows:
      "The campus recording the highest total visitor traffic during the selected period.",
    howCalculated:
      "Campus with the highest sum of recorded visitors in the selected period.",
  },
  "% of Visitors by Week Day": {
    whatItShows:
      "Horizontal percentage distribution of campus visitors by day of the week (Monday through Sunday).",
    howCalculated:
      "Visitors recorded on each day of the week divided by total visitors in the selected period.",
  },
  "Distribution of Visitors by Province": {
    whatItShows:
      "Provincial share of total campus visitor traffic across ICT, Punjab, Sindh, KPK, and Balochistan.",
    howCalculated:
      "Visitors recorded in each province as a percentage of total network visitors.",
  },
  "Top 10 Cities by Visitors": {
    whatItShows:
      "Horizontal bar ranking of the top 10 cities generating the highest campus visitor volume.",
    howCalculated:
      "Cities ranked by total recorded campus visitors in the selected period (top 10 shown).",
  },
  "Visitors by Visit Type": {
    whatItShows:
      "Tabular breakdown of visitor counts and percentage share by visit category with Grand Total.",
    howCalculated:
      "Total visitors and percentage of overall footfall for each visit purpose.",
  },
  "Visitors by Campus": {
    whatItShows:
      "Ranked campus table showing total visitors, inline proportion bar, and percentage share of network traffic.",
    howCalculated:
      "Total visitors and share of network footfall for each individual campus.",
  },
  "Daily Footfall Summary": {
    whatItShows:
      "Date-wise aggregated visitor counts ordered from most recent date to oldest.",
    howCalculated:
      "Total visitors across matching campuses summed for each date.",
  },
  "Campus Daily Visitor Log": {
    whatItShows:
      "Granular log of recent campus-level daily visitor counts by visit type.",
    howCalculated:
      "Lists daily visitor counts by date, campus, city, and visit category.",
  },

  // --- 12. Employee Salary Dashboard (/employee-salary) ---
  "TotalGrossSalary (PKR)": {
    whatItShows:
      "Total gross payroll compensation before statutory and benefit deductions across selected filters.",
    howCalculated:
      "Sum of gross salary across all matching employee payroll records in the selected pay period.",
  },
  "TotalDeduction (PKR)": {
    whatItShows:
      "Cumulative payroll deductions including Income Tax, Provident Fund, Health Insurance, and other adjustments.",
    howCalculated:
      "Sum of income tax, provident fund, health insurance, and other payroll deductions.",
  },
  "NetSalary (PKR)": {
    whatItShows:
      "Total net salary disbursed to employees after subtracting all payroll deductions from gross salary.",
    howCalculated:
      "Total gross payroll minus total payroll deductions.",
  },
  "Campus With Highest Avg Salary": {
    whatItShows:
      "Campus recording the highest average monthly gross salary per employee.",
    howCalculated:
      "Campus with the highest ratio of total gross salary to monthly employee payroll records.",
  },
  "Department With Highest Salary": {
    whatItShows:
      "Department recording the highest average monthly gross salary per employee.",
    howCalculated:
      "Department with the highest average monthly gross salary per employee record.",
  },
  "TotalGrossSalary vs NetSalary": {
    whatItShows:
      "Monthly grouped bar comparison between total gross payroll and net disbursed salary in PKR.",
    howCalculated:
      "Compares total gross pay against net take-home pay for each payroll month.",
  },
  "TotalGrossSalary vs Avg Monthly HC By Year": {
    whatItShows:
      "Multi-year combo chart comparing average monthly headcount (bars) against total annual gross payroll (line).",
    howCalculated:
      "Average monthly paid headcount per year plotted alongside cumulative annual gross payroll.",
  },
  "Deductions Breakdown Combo Chart": {
    whatItShows:
      "Monthly breakdown of TotalDeduction (line) across Tax, ProvidentFund, and HealthInsurance (grouped bars).",
    howCalculated:
      "Monthly totals for income tax, provident fund, and health insurance compared against total deductions.",
  },
  "Campus Name Payroll Breakdown": {
    whatItShows:
      "Campus-wise table of Average Monthly Headcount, Average Salary per Employee, and TotalGrossSalary.",
    howCalculated:
      "Groups payroll records by campus to compute average monthly staff count, average gross pay per employee, and total gross pay.",
  },
  "Department Payroll Breakdown": {
    whatItShows:
      "Department-level table of Average Monthly Headcount, Average Salary per Employee, and TotalGrossSalary.",
    howCalculated:
      "Groups payroll records by department to compute average monthly headcount, average salary per employee, and total gross pay.",
  },
  "Designation Breakdown & Distribution": {
    whatItShows:
      "Ranked visual bar list and table of headcount, average monthly salary, and total gross payroll by designation.",
    howCalculated:
      "Average monthly gross salary per employee and total gross payroll grouped by job designation.",
  },
  "Employee Type Breakdown & Share": {
    whatItShows:
      "Donut share and tabular summary of gross payroll and headcount across employee contract types.",
    howCalculated:
      "Total gross payroll, average headcount, and average salary per employee split by contract type.",
  },
  "Employee Salary Detail Table": {
    whatItShows:
      "Searchable employee-level compensation ledger showing average monthly gross salary and average monthly deduction.",
    howCalculated:
      "Average monthly gross salary and average monthly deductions per employee across the selected pay period.",
  },

  // --- 13. NSE Recovery Dashboard (/recovery) ---
  "Total No. of Invoices": {
    whatItShows:
      "Total number of fee invoices issued across the selected campus, class, subsidiary, and billing period filters.",
    howCalculated:
      "Count of unique student fee invoices matching the active recovery filters.",
  },
  "Billed Amount (PKR)": {
    whatItShows:
      "Total gross fee amount billed across all matching student invoices in PKR.",
    howCalculated:
      "Sum of billed invoice amounts across all matching fee invoices.",
  },
  "Total Recovered Amount": {
    whatItShows:
      "Cumulative PKR fee amount collected from settled and partially recovered invoices.",
    howCalculated:
      "Sum of fee payments recovered on paid-in-full and partially settled invoices.",
  },
  "Recovered Percentage": {
    whatItShows:
      "Percentage of net collectible billed fees (excluding voided invoices) successfully recovered.",
    howCalculated:
      "Total recovered amount divided by net collectible billed amount (total billed minus voided amount).",
  },
  "Outstanding Amount": {
    whatItShows:
      "Total unpaid receivable balance remaining across open and rejected invoices.",
    howCalculated:
      "Total billed amount minus recovered amount and voided amount.",
  },
  "Amount Voided": {
    whatItShows:
      "Total PKR value of voided or cancelled fee invoices excluded from collectible receivables.",
    howCalculated:
      "Sum of billed amounts on invoices marked with Voided status.",
  },
  "Monthly Amount Trend and Distribution by Inv. Status": {
    whatItShows:
      "Monthly financial trajectory comparing Billed Amount (bars), Recovery Amount (bars), and Outstanding Amount (line).",
    howCalculated:
      "Monthly totals for gross billed fees, recovered collections, and remaining unpaid balances.",
  },
  "Monthly No. of Invoices and Distribution by Inv. Status": {
    whatItShows:
      "Monthly stacked bar breakdown of Paid In Full, Open, Rejected, and Voided invoice counts vs. total invoices.",
    howCalculated:
      "Monthly invoice counts stacked by settlement status alongside total invoices issued.",
  },
  "Paid Invoices Scorecard": {
    whatItShows:
      "Summary scorecard and collection insights for invoices settled in full.",
    howCalculated:
      "Paid-in-full invoices as a share of total invoices issued in the selected period.",
  },
  "Total Paid Invoices": {
    whatItShows:
      "Total count of fee challans and invoices marked as Paid In Full.",
    howCalculated:
      "Count of unique student fee invoices with Paid In Full status.",
  },
  "Distribution of Amount by Status": {
    whatItShows:
      "Donut breakdown of total billed PKR by invoice settlement status (Paid In Full, Open, Voided, Rejected).",
    howCalculated:
      "Share of total billed fee value in each invoice status category.",
  },
  "Campus & Region by Recovery Status": {
    whatItShows:
      "Horizontal stacked bar comparison of Recovered, Outstanding, and Voided PKR across campuses and regions.",
    howCalculated:
      "Sums recovered, unpaid outstanding, and voided fee amounts for each campus and region.",
  },
  "Recovery status by Class": {
    whatItShows:
      "Class-level fee collection table detailing Recovered PKR, Outstanding PKR, and Recovery % with Grand Total.",
    howCalculated:
      "Recovered amount divided by collectible billed amount (recovered plus outstanding) for each grade level.",
  },
  "Fine Amount By Region & Campus": {
    whatItShows:
      "Ranked horizontal bar list of late fee fine surcharges levied across campuses and regions.",
    howCalculated:
      "Sum of late-payment fine line items (up to PKR 2,000 per line) grouped by campus and region.",
  },
  "Student Summary Table": {
    whatItShows:
      "Searchable invoice-level student fee recovery ledger showing admission number, campus, class, status, and amount.",
    howCalculated:
      "Lists individual student invoice records with billed, recovered, and outstanding PKR balances.",
  },

  // --- 14. NSE Turnover Dashboard (/turnover) ---
  Headcount: {
    whatItShows:
      "Active employee strength on the latest snapshot date of the current month, excluding resigned and terminated staff.",
    howCalculated:
      "Count of unique active employees on the latest monthly HR roster.",
  },
  "New Joiners": {
    whatItShows:
      "Employees who joined NSE during the current calendar month with month-over-month percentage change.",
    howCalculated:
      "Count of unique employees whose joining date falls within the current reporting month.",
  },
  Leavers: {
    whatItShows:
      "Employees marked as Resigned or Terminated whose last working day falls within the current month.",
    howCalculated:
      "Count of resigned or terminated employees exiting during the current reporting month.",
  },
  "Attrition %": {
    whatItShows:
      "Monthly workforce attrition rate measuring employee exits as a percentage of active headcount.",
    howCalculated:
      "Current-month leavers divided by current-month active employee headcount, expressed as a percentage.",
  },
  "Monthly Headcount Analysis": {
    whatItShows:
      "Month-by-month active employee headcount trend line across the academic and fiscal year.",
    howCalculated:
      "Total active employees recorded at the end of each calendar month.",
  },
  "Monthly New Joiners & Leavers Comparison": {
    whatItShows:
      "Monthly grouped bar comparison between newly onboarded employees (New Joiners) and employee exits (Leavers).",
    howCalculated:
      "Compares monthly new hires against monthly resignations and terminations.",
  },
  "Monthly Attrition % Trend": {
    whatItShows:
      "Monthly workforce attrition percentage trajectory across all months.",
    howCalculated:
      "Monthly employee exits divided by active monthly headcount for each month.",
  },
  "Monthly Analysis": {
    whatItShows:
      "Tabular monthly workforce ledger detailing Headcount, New Joiners, Leavers, Net Change, and Attrition %.",
    howCalculated:
      "Net Change = New Joiners minus Leavers; Attrition % = Leavers divided by Headcount for each month.",
  },
  "Headcount Dist. By Gender": {
    whatItShows:
      "Active workforce gender diversity split (Female vs. Male) across NSE campuses.",
    howCalculated:
      "Share of active employees by gender on the current month's HR snapshot.",
  },
  "This Month Headcount By Province, City, Campus and Region": {
    whatItShows:
      "Expandable geographic drill-down table rolling up active Headcount, New Joiners, and Leavers from Campus to City and Province.",
    howCalculated:
      "Aggregates active staff, new joiners, and leavers across Province → City → Campus hierarchy.",
  },
  "Regional Attrition Summary": {
    whatItShows:
      "Regional retention table comparing active Headcount, Leavers, and Attrition % across regions.",
    howCalculated:
      "Monthly leavers divided by active headcount for each region.",
  },
  "Employee Detail Table": {
    whatItShows:
      "Searchable employee directory from the latest HR strength snapshot showing role, status, and campus assignment.",
    howCalculated:
      "Lists individual employee records with department, designation, contract type, job status, and campus.",
  },

  // --- 15. NSE Std Transfer In & Out Dashboard (/transfer-in-out) ---
  "Total Transfers": {
    whatItShows:
      "Total student transfer transactions (combined incoming and outgoing movements) across the selected filters.",
    howCalculated:
      "Sum of incoming student transfers (Students IN) plus outgoing student transfers (Students OUT).",
  },
  "Students IN": {
    whatItShows:
      "Total students transferred into a receiving NSE campus during the selected date window.",
    howCalculated:
      "Count of student transfer records moving into a destination campus.",
  },
  "Students OUT": {
    whatItShows:
      "Total students transferred out of an originating NSE campus during the selected date window.",
    howCalculated:
      "Count of student transfer records leaving an origin campus.",
  },
  "Net Flow": {
    whatItShows:
      "Net student transfer balance (positive indicates net student inflow; negative indicates net outflow).",
    howCalculated:
      "Students IN minus Students OUT across the selected filters.",
  },
  "Monthly Transfers (Jan 2026 – Nov 2026)": {
    whatItShows:
      "Monthly trajectory of total student transfers across the academic calendar.",
    howCalculated:
      "Total student transfer movements (IN plus OUT) grouped by calendar month.",
  },
  "Transfers By Branch": {
    whatItShows:
      "Grouped horizontal bar chart comparing Students IN vs. Students OUT across NSE school brands.",
    howCalculated:
      "Incoming versus outgoing student transfers grouped by school brand.",
  },
  "Transfers By Region": {
    whatItShows:
      "Regional comparison of incoming vs. outgoing student transfers across NR, CR, and SR.",
    howCalculated:
      "Incoming versus outgoing student transfers grouped by region.",
  },
  "Transfers By Campus": {
    whatItShows:
      "Campus-level table comparing Students IN, Students OUT, inline proportion bars, and Net Flow.",
    howCalculated:
      "Students IN, Students OUT, and Net Flow (IN minus OUT) for each campus.",
  },
  "Transfers By City": {
    whatItShows:
      "City-level table ranking incoming and outgoing student transfers with inline volume bars.",
    howCalculated:
      "Students IN and Students OUT aggregated by campus city.",
  },
  "Transfers By Province": {
    whatItShows:
      "Grouped horizontal bar chart comparing Students IN vs. Students OUT across provinces.",
    howCalculated:
      "Incoming versus outgoing student transfers grouped by province.",
  },
  "Transfers By Province, City & Campus": {
    whatItShows:
      "Interactive 3-tier hierarchical pivot table (Province → City → Campus) with expandable rows and Grand Total.",
    howCalculated:
      "Rolls up Students IN, Students OUT, and Net Flow from Campus to City and Province.",
  },
  "Student Transfer Summary Table": {
    whatItShows:
      "Searchable record-level student transfer audit log showing origin campus, destination campus, admission numbers, and creator.",
    howCalculated:
      "Lists individual student transfer records with old/new admission numbers, origin/destination campuses, and transfer date.",
  },

  // --- 16. Passed Students Dashboard Analysis (/passed-students) ---
  "Students Passed Out Trend Over Time": {
    whatItShows:
      "Monthly trend of students graduating and passing out across NSE campuses.",
    howCalculated:
      "Count of graduated students grouped by pass-out month.",
  },
  "Total Passed Students": {
    whatItShows:
      "Cumulative count of students who have graduated/passed out across the active filter selection.",
    howCalculated:
      "Total graduated student records matching the selected date window and campus filters.",
  },
  "Avg Years to Pass Out": {
    whatItShows:
      "Average academic tenure (in years) from a student's initial admission date to graduation/pass-out date.",
    howCalculated:
      "Average number of years elapsed between each student's admission date and graduation date.",
  },
  "Passed Students by Brand": {
    whatItShows:
      "Ranked table of passed-out students and percentage share by school brand with Grand Total.",
    howCalculated:
      "Graduated student count and percentage share of total completions for each school brand.",
  },
  "Passed Students by Region Code": {
    whatItShows:
      "Regional distribution of passed-out students and percentage share across NR, CR, and SR.",
    howCalculated:
      "Graduated student count and percentage share of total completions by region.",
  },
  "Passed Students by Cluster": {
    whatItShows:
      "Cluster-level ranking of passed-out student volume and percentage share.",
    howCalculated:
      "Graduated student count and percentage share of total completions by school cluster.",
  },
  "Passed Students by Campus": {
    whatItShows:
      "Top campuses ranked by graduated/passed-out student count and percentage share of total completions.",
    howCalculated:
      "Graduated student count and percentage share of total completions for each campus.",
  },
  "Passed Students by Campus City": {
    whatItShows:
      "City-wise breakdown of passed-out student counts and percentage share of network completions.",
    howCalculated:
      "Graduated student count and percentage share of total completions grouped by city.",
  },
  "Passed Students by Class Name": {
    whatItShows:
      "Breakdown of passed-out students by qualifying class/qualification (A-II Pass Out, IG Pass out, LLB, etc.).",
    howCalculated:
      "Graduated student count and percentage share grouped by graduating class level.",
  },
  "Passed Students by Tier Name": {
    whatItShows:
      "Donut share distribution of passed-out students across academic tiers.",
    howCalculated:
      "Graduated student count grouped by academic schooling tier as a percentage of total completions.",
  },
  "Passed Students by Province": {
    whatItShows:
      "Provincial donut share of graduating/passed-out students across Punjab, ICT, Sindh, and KPK.",
    howCalculated:
      "Graduated student count grouped by province as a percentage of total completions.",
  },
  "Raw Data by Student": {
    whatItShows:
      "Searchable student-level graduation ledger displaying admission date, passed date, class, campus, and tenure duration.",
    howCalculated:
      "Lists individual graduated student records with admission date, pass-out date, and total years studied.",
  },

  // --- 17. Parent Concern Dashboard Analysis (/parent-concern) ---
  "Daily Feedback (Nov 1 – Nov 23, 2026)": {
    whatItShows:
      "Daily timeline of parent concerns and visiting feedback logged across campuses.",
    howCalculated:
      "Count of parent feedback cases logged on each calendar day in the selected date window.",
  },
  "Total Feedback Scorecard": {
    whatItShows:
      "Headline count of parent feedback cases logged in the selected period compared against the prior window.",
    howCalculated:
      "Compares total feedback cases in the selected date range against the immediately preceding window of equal length.",
  },
  "Total Feedback": {
    whatItShows:
      "Total parent concern and visiting feedback cases logged in the selected date window.",
    howCalculated:
      "Count of logged parent feedback records matching the selected dates and campus filters.",
  },
  "Feedback by Type": {
    whatItShows:
      "Column chart ranking parent feedback volume across concern categories (Behaviour, Service, Fee, Other).",
    howCalculated:
      "Count of logged parent feedback cases grouped by concern category.",
  },
  "Feedback by Province": {
    whatItShows:
      "Provincial breakdown table of logged parent concerns with inline volume bars and Grand Total.",
    howCalculated:
      "Count of logged parent feedback cases grouped by province.",
  },
  "Feedback by City": {
    whatItShows:
      "City-level breakdown table of logged parent concerns with inline volume bars and Grand Total.",
    howCalculated:
      "Count of logged parent feedback cases grouped by campus city.",
  },
  "Feedback by Risk Status": {
    whatItShows:
      "Donut distribution of parent feedback cases by escalation severity (High, Medium, Low, Unassigned).",
    howCalculated:
      "Share of parent feedback cases in each risk priority level.",
  },
  "Feedback by Region": {
    whatItShows:
      "Regional table of parent concern volume across Central (CR), North (NR), South (SR), and KPK (KR).",
    howCalculated:
      "Count of logged parent feedback cases grouped by region.",
  },
  "Feedback by Cluster": {
    whatItShows:
      "Cluster-level ranking table of parent feedback cases with Grand Total.",
    howCalculated:
      "Count of logged parent feedback cases grouped by campus cluster.",
  },
  "Feedback by Campus": {
    whatItShows:
      "Campus-level table ranking individual campuses by number of logged parent feedback cases.",
    howCalculated:
      "Count of logged parent feedback cases per campus, ordered from highest to lowest.",
  },
  "All Feedback Summary": {
    whatItShows:
      "Complete record-level parent feedback table detailing campus remarks, feedback category, location, and risk status.",
    howCalculated:
      "Lists individual parent concern records with logged remarks, category, campus, city, and risk severity.",
  },
};

export function resolveTooltipMeta(
  title: string,
  sub?: string,
  override?: TooltipMeta,
): TooltipMeta {
  if (override) return override;

  const trimmed = title.trim();
  if (EXACT_TOOLTIPS[trimmed]) {
    return EXACT_TOOLTIPS[trimmed];
  }

  // Dynamic month/day titles across Daily Registration, Student Presence, Employee Attendance, and Turnover
  if (trimmed.startsWith("Walk-ins each day")) {
    return {
      whatItShows:
        "Day-by-day count of prospective families visiting campuses in person during the selected month.",
      howCalculated:
        "Sum of daily walk-in counts submitted by campus front desks for each day of the month.",
    };
  }
  if (trimmed.startsWith("Lowest presence on ")) {
    const dayLabel = trimmed.replace("Lowest presence on ", "");
    return {
      whatItShows: `Branches with at least 20 marked students ranked from lowest to highest attendance percentage on ${dayLabel}.`,
      howCalculated:
        "Students marked present divided by total students marked at each branch on the latest recorded school day.",
    };
  }
  if (trimmed.startsWith("Daily attendance in ")) {
    const monthLabel = trimmed.replace("Daily attendance in ", "");
    return {
      whatItShows: `Day-by-day staff attendance percentage across working days in ${monthLabel}.`,
      howCalculated:
        "Percentage of active staff marked present on each working day (days with at least 50 staff records).",
    };
  }
  if (trimmed.startsWith("Daily Feedback")) {
    return {
      whatItShows:
        "Daily timeline of parent concerns and visiting feedback logged across campuses.",
      howCalculated:
        "Count of parent feedback cases logged on each calendar day in the selected date window.",
    };
  }
  if (trimmed.startsWith("Monthly Transfers")) {
    return {
      whatItShows:
        "Monthly trajectory of total student transfers across the academic calendar.",
      howCalculated:
        "Total student transfer movements (incoming plus outgoing) grouped by calendar month.",
    };
  }
  if (trimmed.startsWith("This Month Headcount By ")) {
    const dim = trimmed.replace("This Month Headcount By ", "");
    return {
      whatItShows: `Active current-month employee headcount broken down by ${dim}.`,
      howCalculated: `Total active employees on the latest monthly HR snapshot grouped by ${dim}.`,
    };
  }
  if (trimmed.startsWith("This Month Leavers By ")) {
    const dim = trimmed.replace("This Month Leavers By ", "");
    return {
      whatItShows: `Current-month employee exits (resignations and terminations) and attrition rate grouped by ${dim}.`,
      howCalculated: `Count of staff exiting this month and their percentage share of active headcount within each ${dim}.`,
    };
  }
  if (trimmed.startsWith("This Month New Joiners By ")) {
    const dim = trimmed.replace("This Month New Joiners By ", "");
    return {
      whatItShows: `Newly hired employees who joined this month alongside active headcount grouped by ${dim}.`,
      howCalculated: `Count of employees whose joining date falls in the current month grouped by ${dim}.`,
    };
  }
  if (trimmed.startsWith("1 · Footfall")) {
    return {
      whatItShows:
        "Campus visitor volume and visit-type breakdown compared against the immediately preceding window of equal length.",
      howCalculated:
        "SUM(visitor counts) in selected date range vs prior equal-length window; % Δ = ((Current − Previous) ÷ Previous) × 100.",
    };
  }
  if (trimmed.startsWith("2 · Daily Registers")) {
    return {
      whatItShows:
        "Front-desk admission inquiry funnel (Walk-ins, Tours, Appointments, Paid Admissions, Bills, Closed) and campus target realization.",
      howCalculated:
        "SUM(daily register counts) across selected dates; Achievement % = (Target Achieved ÷ Total Target) × 100 per campus.",
    };
  }
  if (trimmed.startsWith("3 · Campus Targets") || trimmed.includes("Campus Targets vs.")) {
    return {
      whatItShows:
        "Comparison of total admission target seats against achieved and remaining seats across campuses.",
      howCalculated:
        "Remaining Seats = MAX(0, Total Target − Achieved Seats); sorted by target attainment across reporting campuses.",
    };
  }
  if (trimmed.startsWith("4 · Admissions")) {
    return {
      whatItShows:
        "Confirmed student admissions broken down by acquisition channel/source versus the prior comparison window.",
      howCalculated:
        "COUNT(confirmed admissions) grouped by SourceName in the selected window; % Δ = ((Current − Previous) ÷ Previous) × 100.",
    };
  }
  if (trimmed.startsWith("5 · Withdrawals")) {
    return {
      whatItShows:
        "Student withdrawals (SOS) across academic tiers compared against the immediately preceding window.",
      howCalculated:
        "COUNT(SOS withdrawal records) grouped by academic tier; % Δ = ((Current − Previous) ÷ Previous) × 100.",
    };
  }
  if (trimmed.startsWith("6 · Net Growth")) {
    return {
      whatItShows:
        "Net enrollment growth (confirmed admissions minus SOS withdrawals) alongside opening and closing network student strength.",
      howCalculated:
        "Net Growth = Confirmed Admissions − SOS Withdrawals; Growth % = (Net Growth ÷ Opening Strength) × 100; Strength Change = Closing − Opening Strength.",
    };
  }
  if (trimmed.startsWith("Pass-Outs Peaked in") || trimmed.includes("Students Passed Out Trend")) {
    return {
      whatItShows:
        "Month-by-month volume of graduated/passed-out students across active graduation months.",
      howCalculated:
        "COUNT(distinct passed-out students) grouped by calendar graduation month within the active filter selection.",
    };
  }
  if (trimmed.startsWith("Collection Realization at")) {
    return {
      whatItShows:
        "Monthly comparison of Billed Amount, Recovered Amount, and Outstanding Amount in PKR.",
      howCalculated:
        "SUM(Billed), SUM(Recovered), and SUM(Outstanding) grouped by billing period; Recovery % = (Recovered ÷ Gross Collectible before concessions) × 100.",
    };
  }
  if (trimmed.startsWith("Paid In Full Accounts for")) {
    return {
      whatItShows:
        "Share of billed fee value across Paid In Full, Open, and Voided invoice statuses.",
      howCalculated:
        "SUM(invoice amount in PKR) grouped by settlement status divided by total gross collectible value (before concessions).",
    };
  }
  if (trimmed.includes("Carries Highest Open Balance")) {
    return {
      whatItShows:
        "Campus-by-campus comparison of Recovered, Outstanding, and Voided fee amounts in PKR.",
      howCalculated:
        "SUM(Recovered, Outstanding, Voided PKR) grouped by campus and region, ranked by highest unpaid Outstanding balance.",
    };
  }
  if (trimmed.includes("Carries Highest Class Balance")) {
    return {
      whatItShows:
        "Class-level tuition fee recovery rates and unpaid PKR balances across all student cohorts.",
      howCalculated:
        "Class Recovery % = (Class Recovered PKR ÷ (Class Recovered + Class Outstanding PKR)) × 100.",
    };
  }
  if (trimmed.includes("Leads Late Fee Surcharges")) {
    return {
      whatItShows:
        "Late fee surcharges levied across campuses and regions during the selected billing period.",
      howCalculated:
        "SUM(late fee fine amount in PKR) grouped by campus and region, sorted highest first.",
    };
  }
  if (trimmed.startsWith("Daily Footfall Peaked on")) {
    return {
      whatItShows:
        "Daily visitor footfall trajectory across the selected date window.",
      howCalculated:
        "SUM(visitor counts) logged by campus front desks grouped by visit date; Daily Avg = Total Visitors ÷ Active Days.",
    };
  }
  if (trimmed.startsWith("Daily Concerns Peaked on")) {
    return {
      whatItShows:
        "Daily timeline of parent concerns and visiting feedback logged across campuses.",
      howCalculated:
        "COUNT(parent feedback cases) grouped by submission date within the active date window.",
    };
  }
  if (trimmed.startsWith("Active Headcount Stands at")) {
    return {
      whatItShows:
        "Monthly active employee headcount trajectory across the calendar year.",
      howCalculated:
        "COUNT(active employees) on each monthly HR snapshot; MoM % = ((Current − Prior Month) ÷ Prior Month) × 100.",
    };
  }
  if (trimmed.includes("Executive Brief")) {
    return {
      whatItShows:
        "Two-minute management summary of key performance highlights, current standing, and priority watchlist items.",
      howCalculated:
        "Summarizes headline totals, rates, and campuses needing attention based on the active dashboard filters.",
    };
  }

  // Plain-English fallback for any other dynamic title
  return {
    whatItShows:
      sub ||
      `Shows ${trimmed.toLowerCase()} across the currently selected dashboard filters.`,
    howCalculated:
      "Aggregated directly from live filtered sample data records for the selected period, region, and campus scope.",
  };
}
