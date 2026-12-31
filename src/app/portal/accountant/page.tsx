import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AccountantPortal } from "@/components/portals/AccountantPortal";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function AccountantPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  if (!["accountant", "admin", "super_admin"].includes(user.role)) {
    redirect(ROLE_HOME[user.role]);
  }
  return <AccountantPortal user={user} />;
}
