import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AdminPortal } from "@/components/portals/AdminPortal";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function SuperAdminPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "super_admin") {
    redirect(ROLE_HOME[user.role]);
  }
  return <AdminPortal user={user} isSuperAdmin={true} />;
}
