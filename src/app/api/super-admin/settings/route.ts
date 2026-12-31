import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const settings = await getInstitutionSettings();
  const auditLogs = await db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT 120")
    .all();

  const tables = [
    "users",
    "courses",
    "classes",
    "enrollments",
    "attendance",
    "quran_progress",
    "assignments",
    "submissions",
    "invoices",
    "payments",
    "expenses",
    "admissions",
    "announcements",
    "audit_logs",
  ];
  const tableCounts = await Promise.all(
    tables.map(async (table) => ({
      table,
      count: ((await db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get<{ c: number }>())?.c) || 0,
    }))
  );

  return NextResponse.json({
    settings,
    auditLogs,
    tableCounts,
    databaseStatus: {
      mode: db.storageDescription,
      isPersistentRemote: db.isPersistentRemote,
    },
  });
}

const settingsSchema = z.record(z.string(), z.string().max(500));

export async function PUT(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = settingsSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings payload." }, { status: 400 });
  }

  const allowedKeys = new Set([
    "institute_name_en",
    "institute_name_ur",
    "institute_name_ar",
    "tagline_en",
    "tagline_ur",
    "tagline_ar",
    "contact_email",
    "contact_phone",
    "whatsapp",
    "address_en",
    "address_ur",
    "address_ar",
    "academic_term",
    "currency",
    "currency_symbol",
    "admissions_open",
    "timezone",
    "founded_year",
  ]);

  const db = await getDb();
  const upsert = db.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
  );

  let updatedCount = 0;
  for (const [k, v] of Object.entries(parsed.data)) {
    if (allowedKeys.has(k)) {
      await upsert.run(k, v.trim());
      updatedCount++;
    }
  }

  await logAudit(auth.user, "SETTINGS_UPDATED", "settings", "global", `Updated ${updatedCount} institution settings.`);
  return NextResponse.json({ ok: true, settings: await getInstitutionSettings() });
}
