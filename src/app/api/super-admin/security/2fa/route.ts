import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { buildOtpAuthUri, generateTotpSecret, verifyTotp } from "@/lib/totp";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;
  const row = await (await getDb())
    .prepare("SELECT two_factor_enabled FROM users WHERE id = ?")
    .get<{ two_factor_enabled?: number }>(auth.user.id);
  return NextResponse.json({ enabled: Boolean(row?.two_factor_enabled) });
}

const schema = z.object({
  action: z.enum(["setup", "enable", "disable"]),
  code: z.string().optional(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const db = await getDb();
  if (parsed.data.action === "setup") {
    const secret = generateTotpSecret();
    await db.prepare("UPDATE users SET two_factor_secret = ?, two_factor_enabled = 0 WHERE id = ?").run(
      encryptSecret(secret),
      auth.user.id
    );
    return NextResponse.json({
      ok: true,
      secret,
      otpAuthUri: buildOtpAuthUri(auth.user.email, secret),
    });
  }

  if (parsed.data.action === "enable") {
    const row = await db.prepare("SELECT two_factor_secret FROM users WHERE id = ?").get(auth.user.id) as { two_factor_secret: string | null } | undefined;
    if (!row?.two_factor_secret) return NextResponse.json({ error: "Start 2FA setup first." }, { status: 400 });
    const raw = decryptSecret(row.two_factor_secret);
    if (!verifyTotp(raw, parsed.data.code || "")) {
      return NextResponse.json({ error: "Invalid 6-digit verification code." }, { status: 400 });
    }
    await db.prepare("UPDATE users SET two_factor_enabled = 1 WHERE id = ?").run(auth.user.id);
    await logAudit(auth.user, "2FA_ENABLED", "user", auth.user.id, "Enabled TOTP two-factor authentication for Super Admin.");
    return NextResponse.json({ ok: true, enabled: true });
  }

  if (parsed.data.action === "disable") {
    await db.prepare("UPDATE users SET two_factor_enabled = 0, two_factor_secret = NULL WHERE id = ?").run(auth.user.id);
    await logAudit(auth.user, "2FA_DISABLED", "user", auth.user.id, "Disabled TOTP two-factor authentication.");
    return NextResponse.json({ ok: true, enabled: false });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
