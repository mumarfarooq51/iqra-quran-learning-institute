import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginClient } from "@/components/public/LoginClient";
import { ROLE_HOME } from "@/types";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const sp = await searchParams;
  const expired = sp.expired === "1";

  // Never bounce back to /portal/* when arriving with ?expired=1 (prevents infinite redirect loop)
  if (!expired) {
    const user = await getSessionUser();
    if (user) {
      redirect(ROLE_HOME[user.role]);
    }
  }
  return <LoginClient expired={expired} />;
}
