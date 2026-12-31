import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { hashPassword } from "@/lib/password";
import { hashToken } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";

const schema = z.object({
  token: z.string().min(16),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid reset request." },
      { status: 400 }
    );
  }

  const db = await getDb();
  const hashed = hashToken(parsed.data.token.trim());
  const user = await db
    .prepare(
      "SELECT id, email, password_reset_expires FROM users WHERE password_reset_token = ?"
    )
    .get(hashed) as { id: number; email: string; password_reset_expires: string | null } | undefined;

  if (!user || !user.password_reset_expires) {
    return NextResponse.json({ error: "Invalid or expired reset token." }, { status: 400 });
  }
  if (new Date(user.password_reset_expires).getTime() < Date.now()) {
    return NextResponse.json({ error: "Reset token has expired. Please request a new one." }, { status: 400 });
  }

  await db.prepare(
    `UPDATE users
     SET password_hash = ?, password_reset_token = NULL, password_reset_expires = NULL, updated_at = datetime('now')
     WHERE id = ?`
  ).run(hashPassword(parsed.data.password), user.id);

  await logAudit(null, "PASSWORD_RESET_COMPLETED", "user", user.id, `Password securely reset for ${user.email}.`);
  return NextResponse.json({ ok: true, message: "Password updated successfully. You may now sign in." });
}
