import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AdminPortal } from "@/components/portals/AdminPortal";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  if (!["admin", "super_admin", "department_head"].includes(user.role)) {
    redirect(ROLE_HOME[user.role]);
  }
  return <AdminPortal user={user} isSuperAdmin={false} />;
}
