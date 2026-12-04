/*
  Central Hub list — ONE place to add a dashboard.
  Add a line, set href + live: true when it is built. Card numbers are counted automatically.
*/
export type Dash = {
  name: string;
  desc: string;
  icon: string;
  href?: string;
  live?: boolean;
};

export type Group = {
  key: string;
  name: string;
  icon: string;
  items: Dash[];
};

export const GROUPS: Group[] = [
  {
    key: "student",
    name: "Student Dashboards",
    icon: "GraduationCap",
    items: [
      {
        name: "Admissions",
        desc: "Funnel, targets & yearly intake",
        icon: "GraduationCap",
        href: "/dashboards/admissions",
        live: true,
      },
      {
        name: "Student Strength",
        desc: "Students, seats & levels by campus",
        icon: "Users",
        href: "/dashboards/student-strength",
        live: true,
      },
      {
        name: "Footfall",
        desc: "Campus visitors by day & city",
        icon: "DoorOpen",
        href: "/footfall",
        live: true,
      },
      {
        name: "Daily Registration",
        desc: "Walk-ins, tours & paid admissions",
        icon: "ClipboardList",
        href: "/dashboards/daily-registration",
        live: true,
      },
      {
        name: "Presence & Inactivity",
        desc: "Absence streaks & risk buckets",
        icon: "UserCheck",
        href: "/dashboards/student-presence",
        live: true,
      },
      {
        name: "Transfer In & Out",
        desc: "Moves between campuses & brands",
        icon: "ArrowLeftRight",
        href: "/transfer-in-out",
        live: true,
      },
      {
        name: "Passed Students",
        desc: "Pass-outs & progression",
        icon: "Award",
        href: "/passed-students",
        live: true,
      },
      {
        name: "Parent Concern",
        desc: "Complaints & resolution",
        icon: "MessageSquareWarning",
        href: "/parent-concern",
        live: true,
      },
    ],
  },
  {
    key: "employee",
    name: "Employee Dashboards",
    icon: "Users",
    items: [
      {
        name: "Children Benefit",
        desc: "Staff children on fee benefit",
        icon: "Backpack",
        href: "/dashboards/children-benefit",
        live: true,
      },
      {
        name: "Employee Attendance",
        desc: "Daily attendance by campus",
        icon: "CalendarCheck",
        href: "/dashboards/employee-attendance",
        live: true,
      },
      {
        name: "Employee Qualification",
        desc: "Education levels by branch",
        icon: "BookOpenCheck",
        href: "/dashboards/employee-qualification",
        live: true,
      },
      {
        name: "Employee Certification",
        desc: "Staff certificates & training",
        icon: "BadgeCheck",
        href: "/dashboards/employee-certification",
        live: true,
      },
      {
        name: "Employee Salary Dashboard",
        desc: "Gross, deductions & net pay",
        icon: "Wallet",
        href: "/employee-salary",
        live: true,
      },
      {
        name: "Service Hub Tickets",
        desc: "Requests, status & TAT",
        icon: "Ticket",
        href: "/dashboards/service-hub",
        live: true,
      },
    ],
  },
  {
    key: "finance",
    name: "Finance Dashboards",
    icon: "Wallet",
    items: [
      {
        name: "Turnover",
        desc: "Headcount, joiners & attrition",
        icon: "TrendingDown",
        href: "/turnover",
        live: true,
      },
      {
        name: "NSE Recovery Dashboard",
        desc: "Billed vs recovered fees",
        icon: "HandCoins",
        href: "/recovery",
        live: true,
      },
      {
        name: "Open Invoices",
        desc: "Paid, open & voided invoices",
        icon: "Receipt",
        href: "/dashboards/open-invoices",
        live: true,
      },
    ],
  },
  {
    key: "ho",
    name: "Head Office",
    icon: "Building2",
    items: [
      {
        name: "NSE Dashboards One-Pager",
        desc: "Executive summary across all areas",
        icon: "LayoutDashboard",
        href: "/one-pager",
        live: true,
      },
      {
        name: "BI Data Driven Decisions",
        desc: "Who uses the dashboards & access",
        icon: "ShieldCheck",
        href: "/dashboards/bi-usage",
        live: true,
      },
    ],
  },
];

export const DASHBOARDS: Dash[] = GROUPS.flatMap((group) => group.items);
