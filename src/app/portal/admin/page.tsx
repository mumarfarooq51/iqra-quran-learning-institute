import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AdminPortal } from "@/components/portals/AdminPortal";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!["admin", "super_admin"].includes(user.role)) {
    redirect(ROLE_HOME[user.role]);
  }
  return <AdminPortal user={user} isSuperAdmin={false} />;
}
