import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { dispatchWhatsAppNotification, getPublicWhatsAppConfig } from "@/lib/whatsapp";

export async function GET() {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const config = getPublicWhatsAppConfig();
  const logs = await db
    .prepare(
      `SELECT l.*, a.application_no, a.student_name
       FROM whatsapp_logs l
       LEFT JOIN admissions a ON a.id = l.admission_id
       ORDER BY l.created_at DESC, l.id DESC LIMIT 100`
    )
    .all();

  return NextResponse.json({ config, logs: toPlain(logs) });
}

const configSchema = z.object({
  phoneNumberId: z.string().max(120).optional().default(""),
  businessAccountId: z.string().max(120).optional().default(""),
  accessToken: z.string().max(1000).optional().default(""), // empty = preserve existing
  adminWhatsappNumber: z.string().max(40).optional().default(""),
  templateName: z.string().max(120).optional().default(""),
  templateLanguage: z.string().max(20).optional().default("en_US"),
  webhookVerifyToken: z.string().max(200).optional().default(""),
  isEnabled: z.boolean().optional().default(false),
});

export async function PUT(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = configSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid WhatsApp configuration payload." }, { status: 400 });
  }

  const d = parsed.data;
  const db = await getDb();
  const existing = await db.prepare("SELECT access_token_encrypted, webhook_verify_token FROM whatsapp_config WHERE id = 1").get() as
    | { access_token_encrypted: string | null; webhook_verify_token: string | null }
    | undefined;

  const encryptedToken =
    d.accessToken && !d.accessToken.includes("•")
      ? encryptSecret(d.accessToken.trim())
      : existing?.access_token_encrypted || null;

  const webhookToken =
    d.webhookVerifyToken.trim() || existing?.webhook_verify_token || null;

  await db.prepare(
    `INSERT INTO whatsapp_config (
      id, phone_number_id, business_account_id, access_token_encrypted,
      admin_whatsapp_number, template_name, template_language, webhook_verify_token, is_enabled, updated_at
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      phone_number_id = excluded.phone_number_id,
      business_account_id = excluded.business_account_id,
      access_token_encrypted = excluded.access_token_encrypted,
      admin_whatsapp_number = excluded.admin_whatsapp_number,
      template_name = excluded.template_name,
      template_language = excluded.template_language,
      webhook_verify_token = excluded.webhook_verify_token,
      is_enabled = excluded.is_enabled,
      updated_at = datetime('now')`
  ).run(
    d.phoneNumberId.trim() || null,
    d.businessAccountId.trim() || null,
    encryptedToken,
    d.adminWhatsappNumber.trim() || null,
    d.templateName.trim() || null,
    d.templateLanguage.trim() || "en_US",
    webhookToken,
    d.isEnabled ? 1 : 0
  );

  await logAudit(auth.user, "WHATSAPP_CONFIG_UPDATED", "whatsapp_config", "1", "Updated WhatsApp Business Cloud API integration settings.");
  return NextResponse.json({ ok: true, config: getPublicWhatsAppConfig() });
}

const actionSchema = z.object({
  action: z.enum(["test", "retry"]),
  logId: z.coerce.number().int().positive().optional(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = actionSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  if (parsed.data.action === "test") {
    const res = await dispatchWhatsAppNotification({
      dedupeKey: `test:${Date.now()}`,
      notificationType: "test",
      bodyText:
        "Assalam-o-Alaikum!\n\nThis is a test notification from IQRA QURAN LEARNING INSTITUTE LMS confirming your WhatsApp Business Cloud API integration.",
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 502 });
  }

  if (parsed.data.action === "retry" && parsed.data.logId) {
    const db = await getDb();
    const row = await db.prepare("SELECT * FROM whatsapp_logs WHERE id = ?").get(parsed.data.logId) as
      | {
          id: number;
          dedupe_key: string;
          admission_id: number | null;
          recipient: string;
          notification_type: "admin_alert" | "applicant_confirm" | "decision" | "test";
          message_body: string;
        }
      | undefined;
    if (!row) return NextResponse.json({ error: "Notification log not found." }, { status: 404 });

    const res = await dispatchWhatsAppNotification({
      dedupeKey: row.dedupe_key,
      admissionId: row.admission_id,
      recipient: row.recipient !== "UNCONFIGURED" ? row.recipient : undefined,
      notificationType: row.notification_type,
      bodyText: row.message_body,
      existingLogId: row.id,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 502 });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
