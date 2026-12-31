import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { TeacherPortal } from "@/components/portals/TeacherPortal";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function TeacherPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  if (!["teacher", "admin", "super_admin"].includes(user.role)) {
    redirect(ROLE_HOME[user.role]);
  }
  return <TeacherPortal user={user} />;
}
