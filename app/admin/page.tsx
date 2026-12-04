import DashboardShell from "@/components/shell/DashboardShell";
import AdminUsersClient from "@/components/admin/AdminUsersClient";

export const metadata = {
  title: "Admin Settings · User & Role Management",
};

export default function AdminPage() {
  return (
    <DashboardShell
      active="/admin"
      area="Administration"
      name="Admin Settings"
      live
      hasData
    >
      <AdminUsersClient />
    </DashboardShell>
  );
}

