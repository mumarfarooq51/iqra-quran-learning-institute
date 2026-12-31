import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await logAudit(user, "LOGOUT", "user", user.id, "User signed out.");
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
