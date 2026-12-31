import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["admin", "super_admin", "department_head"]);
  if ("error" in auth) return auth.error;

  const courseId = Number((await context.params).id);
  const db = await getDb();

  const enrollments = await db
    .prepare(
      `SELECT e.*, u.full_name as student_name, u.email as student_email, cl.name as class_name
       FROM enrollments e
       JOIN users u ON u.id = e.student_id
       JOIN classes cl ON cl.id = e.class_id
       WHERE e.course_id = ?
       ORDER BY e.enrolled_at DESC`
    )
    .all(courseId);

  const classes = await db
    .prepare("SELECT id, name FROM classes WHERE course_id = ? ORDER BY id ASC")
    .all(courseId);

  const students = await db
    .prepare("SELECT id, full_name, email FROM users WHERE role = 'student' AND is_active = 1 ORDER BY full_name ASC")
    .all();

  return NextResponse.json({
    enrollments: toPlain(enrollments),
    classes: toPlain(classes),
    students: toPlain(students),
  });
}

const enrollSchema = z.object({
  studentId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive().optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["admin", "super_admin", "department_head"]);
  if ("error" in auth) return auth.error;

  const courseId = Number((await context.params).id);
  const parsed = enrollSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid student selection." }, { status: 400 });

  const db = await getDb();
  const course = await db.prepare("SELECT id, title_en, status, max_students, assigned_teacher_id FROM courses WHERE id = ?").get(courseId) as
    | { id: number; title_en: string; status: string; max_students: number; assigned_teacher_id: number | null }
    | undefined;
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });
  if (course.status === "archived") {
    return NextResponse.json({ error: "Archived courses cannot accept new enrollments." }, { status: 400 });
  }

  let classId = parsed.data.classId;
  if (!classId) {
    const existingClass = await db
      .prepare("SELECT id FROM classes WHERE course_id = ? LIMIT 1")
      .get(courseId) as { id: number } | undefined;
    if (existingClass) {
      classId = existingClass.id;
    } else {
      const created = await db
        .prepare(
          "INSERT INTO classes (course_id, teacher_id, name, schedule_days, schedule_time, timezone, max_students, status) VALUES (?, ?, ?, 'Mon–Fri', '06:00 PM', 'PKT', ?, 'active')"
        )
        .run(courseId, course.assigned_teacher_id, `${course.title_en} — Batch A`, course.max_students || 30);
      classId = Number(created.lastInsertRowid);
    }
  }

  await db.prepare(
    "INSERT OR IGNORE INTO enrollments (student_id, class_id, course_id, enrolled_at, status) VALUES (?, ?, ?, date('now'), 'active')"
  ).run(parsed.data.studentId, classId, courseId);

  await logAudit(auth.user, "STUDENT_ENROLLED", "course", courseId, `Enrolled student #${parsed.data.studentId} into "${course.title_en}".`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["admin", "super_admin", "department_head"]);
  if ("error" in auth) return auth.error;

  const courseId = Number((await context.params).id);
  const { searchParams } = new URL(req.url);
  const enrollmentId = Number(searchParams.get("enrollmentId"));
  if (!enrollmentId) return NextResponse.json({ error: "Missing enrollmentId." }, { status: 400 });

  await (await getDb()).prepare("DELETE FROM enrollments WHERE id = ? AND course_id = ?").run(enrollmentId, courseId);
  return NextResponse.json({ ok: true });
}
