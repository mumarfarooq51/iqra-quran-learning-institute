import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { hashToken } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const db = await getDb();
  const emailNorm = parsed.data.email.trim().toLowerCase();
  const user = await db.prepare("SELECT id, email, role FROM users WHERE LOWER(email) = ?").get(emailNorm) as
    | { id: number; email: string; role: string }
    | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashed = hashToken(rawToken);
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await db.prepare(
      "UPDATE users SET password_reset_token = ?, password_reset_expires = ? WHERE id = ?"
    ).run(hashed, expires, user.id);

    await logAudit(
      null,
      "PASSWORD_RESET_REQUESTED",
      "user",
      user.id,
      `Password reset link issued for ${user.email}.`
    );

    // Never expose tokens in production API responses; in local development return only a note for SMTP config
    if (process.env.SMTP_HOST) {
      // Production SMTP delivery hook goes here
    }
  }

  // Always return a generic non-enumerating success message
  return NextResponse.json({
    ok: true,
    message:
      "If an account matches that email, a password reset instruction has been logged. For immediate assistance, contact your institute administrator.",
  });
}
