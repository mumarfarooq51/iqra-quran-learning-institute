import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const attendanceSchema = z.object({
  classId: z.coerce.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  records: z.array(
    z.object({
      studentId: z.coerce.number().int().positive(),
      status: z.enum(["present", "absent", "late", "excused"]),
      remarks: z.string().max(240).optional().nullable(),
    })
  ).min(1),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["teacher", "admin", "super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = attendanceSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid attendance payload." }, { status: 400 });
  }

  const db = await getDb();
  if (auth.user.role === "teacher") {
    const owns = await db
      .prepare("SELECT id FROM classes WHERE id = ? AND teacher_id = ?")
      .get(parsed.data.classId, auth.user.id);
    if (!owns) {
      return NextResponse.json({ error: "You are not assigned to this class." }, { status: 403 });
    }
  }

  const upsert = db.prepare(`
    INSERT INTO attendance (class_id, student_id, date, status, remarks, marked_by)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(class_id, student_id, date)
    DO UPDATE SET status = excluded.status, remarks = excluded.remarks, marked_by = excluded.marked_by
  `);

  const checkEnrolled = db.prepare(
    "SELECT id FROM enrollments WHERE class_id = ? AND student_id = ? AND status = 'active'"
  );

  for (const r of parsed.data.records) {
    if (auth.user.role === "teacher" && !await checkEnrolled.get(parsed.data.classId, r.studentId)) {
      return NextResponse.json(
        { error: `Forbidden: student #${r.studentId} is not enrolled in this class.` },
        { status: 403 }
      );
    }
  }

  for (const r of parsed.data.records) {
    await upsert.run(
      parsed.data.classId,
      r.studentId,
      parsed.data.date,
      r.status,
      r.remarks?.trim() || null,
      auth.user.id
    );
  }

  await logAudit(
    auth.user,
    "ATTENDANCE_MARKED",
    "class",
    parsed.data.classId,
    `Marked attendance for ${parsed.data.records.length} students on ${parsed.data.date}.`
  );

  return NextResponse.json({ ok: true, count: parsed.data.records.length });
}
