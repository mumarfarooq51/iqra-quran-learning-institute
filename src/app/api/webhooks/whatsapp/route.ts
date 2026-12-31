import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/db";

// Meta WhatsApp Webhook Verification (GET)
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const db = await getDb();
  const cfg = await db.prepare("SELECT webhook_verify_token FROM whatsapp_config WHERE id = 1").get() as
    | { webhook_verify_token: string | null }
    | undefined;
  const expected = cfg?.webhook_verify_token || process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Webhook verification failed." }, { status: 403 });
}

// Meta WhatsApp Webhook Delivery Events (POST) with HMAC-SHA256 validation
export async function POST(req: Request) {
  const rawBody = await req.text();
  const appSecret = process.env.WHATSAPP_APP_SECRET;

  if (appSecret) {
    const sig = req.headers.get("x-hub-signature-256") || "";
    const expected = "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
    try {
      if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
        return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
  }

  try {
    const payload = JSON.parse(rawBody) as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            statuses?: Array<{ id?: string; status?: string; errors?: Array<{ title?: string }> }>;
          };
        }>;
      }>;
    };
    const db = await getDb();
    for (const entry of payload.entry || []) {
      for (const ch of entry.changes || []) {
        for (const st of ch.value?.statuses || []) {
          if (!st.id) continue;
          if (st.status === "failed") {
            await db.prepare(
              "UPDATE whatsapp_logs SET status = 'failed', error_message = ?, updated_at = datetime('now') WHERE provider_message_id = ?"
            ).run(st.errors?.[0]?.title || "Delivery failed on WhatsApp network", st.id);
          } else if (st.status === "delivered" || st.status === "read" || st.status === "sent") {
            await db.prepare(
              "UPDATE whatsapp_logs SET status = 'sent', error_message = NULL, updated_at = datetime('now') WHERE provider_message_id = ?"
            ).run(st.id);
          }
        }
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Malformed webhook payload." }, { status: 400 });
  }
}
