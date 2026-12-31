import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AdminPortal } from "@/components/portals/AdminPortal";

export const dynamic = "force-dynamic";

export default async function SuperAdminPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  if (user.role !== "super_admin") {
    redirect("/login");
  }
  return <AdminPortal user={user} isSuperAdmin={true} />;
}
