import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ParentPortal } from "@/components/portals/ParentPortal";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function ParentPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  if (!["parent", "admin", "super_admin"].includes(user.role)) {
    redirect(ROLE_HOME[user.role]);
  }
  return <ParentPortal user={user} />;
}
