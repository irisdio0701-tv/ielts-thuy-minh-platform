import { PageHero } from "@/components/PageHero";
import { AdminUserManagementPanel } from "@/components/AdminUserManagementPanel";
import { listAdminUsers } from "@/modules/auth/userManagement";

export default async function AdminStudentsPage() {
  const data = await listAdminUsers({ pageSize: 50 });
  return (
    <>
      <PageHero
        kicker="Administration"
        title="Student, Teacher, and Admin Users"
        description="Manage platform users from the production database. Role changes are protected by server-side admin permissions and written to the audit log when available."
        aside={<p>Students cannot access other students&apos; data. Admin-only APIs enforce role checks server-side.</p>}
      />
      <AdminUserManagementPanel initialUsers={data.users} pageCount={data.pagination.pageCount} total={data.pagination.total} />
    </>
  );
}
