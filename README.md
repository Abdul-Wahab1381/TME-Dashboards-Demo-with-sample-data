# Education BI Hub (sample-data demo)

A copy of the dashboard hub's design, layout and structure that runs entirely on **generated sample data**.
No BigQuery, Firebase or other cloud account is needed. The school group, campuses, students, staff and
invoices are all made up (24 campuses, 3 brands, about 14,000 students, about 1,000 staff).

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

Sign in with a demo account:

| Email | Password | Access |
|---|---|---|
| admin@demo.edu | Admin@123 | everything, plus the Admin page |
| analyst@demo.edu | Demo@123 | 5 dashboards |
| viewer@demo.edu | Demo@123 | One-Pager only |

Optional environment variables are in `.env.example` (`SESSION_SECRET`, demo passwords).

## The 19 dashboards

Head office: One-Pager, BI Data Driven (usage) · Student: Admissions, Student Strength, Daily Registration,
Presence & Inactivity, Footfall, Transfer In & Out, Passed Students, Parent Concern ·
Employee: Children Benefit, Salary, Attendance, Qualification, Certification, Service Hub Tickets ·
Finance & HR: Turnover, Recovery, Open Invoices.

## Where things live

```
app/                  pages + API routes (unchanged structure)
components/           UI, charts, shell, per-dashboard clients
lib/data/<dashboard>/ each dashboard's data module (aggregation + view logic, untouched)
lib/sample/           the sample data
  world.ts            campuses, brands, regions, classes
  core.ts             seeded random numbers + date helpers (data is always relative to today)
  strength-admissions.ts, hr.ts, ops.ts   data for the "loader" dashboards
  raw.ts + mock-client.ts                 table-shaped rows for the "raw row" dashboards
lib/data-utils.ts     12-hour in-memory cache + small helpers
lib/demo-users.ts     in-memory demo users (Admin page works; resets on restart)
```

The numbers are deterministic (same on every run) and always end yesterday, so the dashboards look current.

## Connecting real data later

Each `lib/data/<dashboard>` module only needs the same row shapes the sample code returns.
Replace the call into `lib/sample/...` (or `mockBigQuery` in the raw-row services) with your own query,
and replace `lib/demo-users.ts` and `lib/server-auth.ts` with real authentication and hashed passwords.
Do not deploy the demo login with real data.
