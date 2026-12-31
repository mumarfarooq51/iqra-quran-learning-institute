import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const annSchema = z.object({
  titleEn: z.string().min(3).max(160),
  titleUr: z.string().max(160).optional(),
  titleAr: z.string().max(160).optional(),
  bodyEn: z.string().min(5).max(1500),
  bodyUr: z.string().max(1500).optional(),
  bodyAr: z.string().max(1500).optional(),
  audience: z.enum(["all", "public", "students", "teachers", "parents"]).default("all"),
  isPinned: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["admin", "super_admin", "department_head"]);
  if ("error" in auth) return auth.error;

  const parsed = annSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please provide title and message." }, { status: 400 });
  }

  const db = await getDb();
  const res = await db
    .prepare(
      `INSERT INTO announcements (title_en, title_ur, title_ar, body_en, body_ur, body_ar, audience, is_pinned, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.titleEn.trim(),
      parsed.data.titleUr?.trim() || parsed.data.titleEn.trim(),
      parsed.data.titleAr?.trim() || parsed.data.titleEn.trim(),
      parsed.data.bodyEn.trim(),
      parsed.data.bodyUr?.trim() || parsed.data.bodyEn.trim(),
      parsed.data.bodyAr?.trim() || parsed.data.bodyEn.trim(),
      parsed.data.audience,
      parsed.data.isPinned ? 1 : 0,
      auth.user.id
    );

  await logAudit(auth.user, "ANNOUNCEMENT_PUBLISHED", "announcement", Number(res.lastInsertRowid), `Published "${parsed.data.titleEn}" (${parsed.data.audience}).`);
  return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireApiAuth(["admin", "super_admin", "department_head"]);
  if ("error" in auth) return auth.error;

  const body = (await req.json()) as { inquiryId?: number; status?: string };
  if (!body.inquiryId || !body.status || !["new", "in_progress", "resolved"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid inquiry update." }, { status: 400 });
  }

  const db = await getDb();
  await db.prepare("UPDATE inquiries SET status = ? WHERE id = ?").run(body.status, body.inquiryId);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const auth = await requireApiAuth(["admin", "super_admin", "department_head"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Missing announcement id." }, { status: 400 });

  await (await getDb()).prepare("DELETE FROM announcements WHERE id = ?").run(id);
  await logAudit(auth.user, "ANNOUNCEMENT_DELETED", "announcement", id, "Removed announcement.");
  return NextResponse.json({ ok: true });
}
