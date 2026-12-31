import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { StudentPortal } from "@/components/portals/StudentPortal";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function StudentPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  if (!["student", "librarian", "admin", "super_admin"].includes(user.role)) {
    redirect(ROLE_HOME[user.role]);
  }
  return <StudentPortal user={user} />;
}
