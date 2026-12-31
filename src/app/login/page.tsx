import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginClient } from "@/components/public/LoginClient";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect(ROLE_HOME[user.role]);
  }
  return <LoginClient />;
}
