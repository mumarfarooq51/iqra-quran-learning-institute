import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const progressSchema = z.object({
  studentId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive(),
  recordDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lessonType: z.enum(["sabaq", "sabqi", "manzil", "qaida", "nazra", "tajweed"]),
  surahName: z.string().min(2).max(120),
  juzNumber: z.coerce.number().int().min(1).max(30).optional().nullable(),
  ayahFrom: z.coerce.number().int().min(1).max(286).optional().nullable(),
  ayahTo: z.coerce.number().int().min(1).max(286).optional().nullable(),
  linesOrPages: z.string().max(60).optional().nullable(),
  quality: z.enum(["excellent", "good", "needs_practice", "repeat"]),
  remarks: z.string().max(500).optional().nullable(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["teacher", "admin", "super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = progressSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check all Quran progress fields." }, { status: 400 });
  }

  const db = await getDb();
  if (auth.user.role === "teacher") {
    const owns = await db
      .prepare("SELECT id FROM classes WHERE id = ? AND teacher_id = ?")
      .get(parsed.data.classId, auth.user.id);
    if (!owns) {
      return NextResponse.json({ error: "You are not assigned to this class." }, { status: 403 });
    }
    const enrolled = await db
      .prepare("SELECT id FROM enrollments WHERE class_id = ? AND student_id = ? AND status = 'active'")
      .get(parsed.data.classId, parsed.data.studentId);
    if (!enrolled) {
      return NextResponse.json({ error: "Forbidden: student is not enrolled in your assigned class." }, { status: 403 });
    }
  }

  const res = await db
    .prepare(
      `INSERT INTO quran_progress (student_id, class_id, teacher_id, record_date, lesson_type, surah_name, juz_number, ayah_from, ayah_to, lines_or_pages, quality, remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.studentId,
      parsed.data.classId,
      auth.user.id,
      parsed.data.recordDate,
      parsed.data.lessonType,
      parsed.data.surahName.trim(),
      parsed.data.juzNumber || null,
      parsed.data.ayahFrom || null,
      parsed.data.ayahTo || null,
      parsed.data.linesOrPages?.trim() || null,
      parsed.data.quality,
      parsed.data.remarks?.trim() || null
    );

  await logAudit(
    auth.user,
    "PROGRESS_LOGGED",
    "quran_progress",
    Number(res.lastInsertRowid),
    `Recorded ${parsed.data.lessonType} (${parsed.data.surahName}) for student #${parsed.data.studentId}.`
  );

  return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
}
