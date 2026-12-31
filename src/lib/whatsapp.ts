import { getDb, toPlain } from "@/db";
import { decryptSecret, maskSecret } from "@/lib/crypto";

export interface WhatsAppPublicConfig {
  phoneNumberId: string;
  businessAccountId: string;
  adminWhatsappNumber: string;
  templateName: string;
  templateLanguage: string;
  isEnabled: boolean;
  hasAccessToken: boolean;
  accessTokenMasked: string;
  hasWebhookToken: boolean;
  updatedAt: string | null;
}

interface RawConfig {
  id: number;
  phone_number_id: string | null;
  business_account_id: string | null;
  access_token_encrypted: string | null;
  admin_whatsapp_number: string | null;
  template_name: string | null;
  template_language: string | null;
  webhook_verify_token: string | null;
  is_enabled: number;
  updated_at: string | null;
}

async function getRawConfig(): Promise<RawConfig | null> {
  const db = await getDb();
  const row = await db.prepare("SELECT * FROM whatsapp_config WHERE id = 1").get<RawConfig>();
  return row ? toPlain(row) : null;
}

export async function getPublicWhatsAppConfig(): Promise<WhatsAppPublicConfig> {
  const row = await getRawConfig();
  const decrypted = decryptSecret(row?.access_token_encrypted);
  return {
    phoneNumberId: row?.phone_number_id || process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    businessAccountId: row?.business_account_id || process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || "",
    adminWhatsappNumber: row?.admin_whatsapp_number || process.env.ADMIN_WHATSAPP_NUMBER || "",
    templateName: row?.template_name || "",
    templateLanguage: row?.template_language || "en_US",
    isEnabled: Boolean(row?.is_enabled),
    hasAccessToken: Boolean(decrypted || process.env.WHATSAPP_ACCESS_TOKEN),
    accessTokenMasked: maskSecret(decrypted || process.env.WHATSAPP_ACCESS_TOKEN || ""),
    hasWebhookToken: Boolean(row?.webhook_verify_token || process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN),
    updatedAt: row?.updated_at || null,
  };
}

export function buildAdmissionAlertText(params: {
  applicationId: string;
  studentName: string;
  fatherName: string;
  phoneNumber: string;
  courseName: string;
  departmentName: string;
  submissionDate: string;
}): string {
  return [
    "Assalam-o-Alaikum!",
    "",
    "New Admission Application Received.",
    "",
    "IQRA QURAN LEARNING INSTITUTE",
    "",
    "A new student has submitted an admission application.",
    "",
    "Application Details:",
    "",
    `- Application ID: ${params.applicationId}`,
    `- Student Name: ${params.studentName}`,
    `- Father's Name: ${params.fatherName}`,
    `- Contact Number: ${params.phoneNumber}`,
    `- Course Applied For: ${params.courseName}`,
    `- Department: ${params.departmentName}`,
    `- Submission Date: ${params.submissionDate}`,
    "",
    "Please log in to the Admin Dashboard to review the application.",
    "",
    "Admission Status: Pending Review.",
    "",
    "Thank you.",
    "",
    "IQRA QURAN LEARNING INSTITUTE",
  ].join("\n");
}

function normalizePhone(num: string): string {
  return num.replace(/[^\d]/g, "");
}

async function sendToGraphApi(params: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  bodyText: string;
  templateName?: string;
  templateLanguage?: string;
  templateVariables?: string[];
}): Promise<{ ok: true; messageId: string } | { ok: false; error: string; retryable: boolean }> {
  const endpoint = `https://graph.facebook.com/v21.0/${params.phoneNumberId}/messages`;
  const payload = params.templateName
    ? {
        messaging_product: "whatsapp",
        to: params.to,
        type: "template",
        template: {
          name: params.templateName,
          language: { code: params.templateLanguage || "en_US" },
          components: params.templateVariables?.length
            ? [
                {
                  type: "body",
                  parameters: params.templateVariables.map((v) => ({ type: "text", text: v })),
                },
              ]
            : undefined,
        },
      }
    : {
        messaging_product: "whatsapp",
        to: params.to,
        type: "text",
        text: { body: params.bodyText },
      };

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };
    if (res.ok && json.messages?.[0]?.id) {
      return { ok: true, messageId: json.messages[0].id };
    }
    const errMsg = json.error?.message || `WhatsApp API responded with HTTP ${res.status}`;
    const retryable = res.status === 429 || res.status >= 500;
    return { ok: false, error: errMsg, retryable };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error reaching WhatsApp Cloud API",
      retryable: true,
    };
  }
}

export async function dispatchWhatsAppNotification(input: {
  dedupeKey: string;
  admissionId?: number | null;
  recipient?: string;
  notificationType: "admin_alert" | "applicant_confirm" | "decision" | "test";
  bodyText: string;
  templateVariables?: string[];
  existingLogId?: number;
}): Promise<{ ok: boolean; status: "sent" | "failed"; logId: number; error?: string; deduplicated?: boolean }> {
  const db = await getDb();

  // Deduplication guard (unless manually retrying an existing failed log)
  if (!input.existingLogId) {
    const existing = await db
      .prepare("SELECT id, status FROM whatsapp_logs WHERE dedupe_key = ?")
      .get<{ id: number; status: "pending" | "sent" | "failed" }>(input.dedupeKey);
    if (existing && existing.status === "sent") {
      return { ok: true, status: "sent", logId: existing.id, deduplicated: true };
    }
  }

  const raw = await getRawConfig();
  const phoneNumberId = raw?.phone_number_id || process.env.WHATSAPP_PHONE_NUMBER_ID || "";
  const accessToken = decryptSecret(raw?.access_token_encrypted) || process.env.WHATSAPP_ACCESS_TOKEN || "";
  const recipient = normalizePhone(
    input.recipient || raw?.admin_whatsapp_number || process.env.ADMIN_WHATSAPP_NUMBER || ""
  );
  const enabled = raw ? Boolean(raw.is_enabled) : Boolean(phoneNumberId && accessToken && recipient);

  let logId = input.existingLogId || 0;
  if (!logId) {
    const ins = await db
      .prepare(
        `INSERT OR IGNORE INTO whatsapp_logs (dedupe_key, admission_id, recipient, notification_type, message_body, status, attempts)
         VALUES (?, ?, ?, ?, ?, 'pending', 0)`
      )
      .run(
        input.dedupeKey,
        input.admissionId ?? null,
        recipient || "UNCONFIGURED",
        input.notificationType,
        input.bodyText
      );
    logId = Number(ins.lastInsertRowid);
    if (!logId) {
      const existing = await db.prepare("SELECT id FROM whatsapp_logs WHERE dedupe_key = ?").get<{ id: number }>(input.dedupeKey);
      logId = existing?.id || 0;
    }
  }

  // Honest validation: NEVER pretend notification was sent without real API confirmation
  if (!enabled || !phoneNumberId || !accessToken || !recipient) {
    const reason = !enabled
      ? "WhatsApp integration is disabled in Super Admin settings."
      : !phoneNumberId || !accessToken
        ? "WhatsApp Business Phone Number ID or API Access Token is not configured."
        : "Recipient / Admin WhatsApp number is not configured.";
    await db.prepare(
      `UPDATE whatsapp_logs SET status = 'failed', error_message = ?, attempts = attempts + 1, updated_at = datetime('now') WHERE id = ?`
    ).run(reason, logId);
    return { ok: false, status: "failed", logId, error: reason };
  }

  // Retry up to 3 times on transient failures
  let lastError = "Unknown error";
  for (let attempt = 1; attempt <= 3; attempt++) {
    const result = await sendToGraphApi({
      phoneNumberId,
      accessToken,
      to: recipient,
      bodyText: input.bodyText,
      templateName:
        input.notificationType === "admin_alert" && raw?.template_name ? raw.template_name : undefined,
      templateLanguage: raw?.template_language || "en_US",
      templateVariables: input.templateVariables,
    });

    if (result.ok) {
      await db.prepare(
        `UPDATE whatsapp_logs
         SET status = 'sent', provider_message_id = ?, error_message = NULL, attempts = attempts + ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(result.messageId, attempt, logId);
      return { ok: true, status: "sent", logId };
    }

    lastError = result.error;
    if (!result.retryable) break;
    await new Promise((resolve) => setTimeout(resolve, attempt * 400));
  }

  await db.prepare(
    `UPDATE whatsapp_logs
     SET status = 'failed', error_message = ?, attempts = attempts + 1, updated_at = datetime('now')
     WHERE id = ?`
  ).run(lastError, logId);

  return { ok: false, status: "failed", logId, error: lastError };
}
