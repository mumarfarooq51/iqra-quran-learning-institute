import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth(["teacher", "super_admin", "admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const isTeacher = auth.user.role === "teacher";

  const classes = isTeacher
    ? await db
        .prepare(
          `SELECT cl.*, c.title_en as course_title, c.category,
                  (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = cl.id AND e.status = 'active') as student_count
           FROM classes cl
           JOIN courses c ON c.id = cl.course_id
           WHERE cl.teacher_id = ?
           ORDER BY cl.id ASC`
        )
        .all(auth.user.id)
    : await db
        .prepare(
          `SELECT cl.*, c.title_en as course_title, c.category,
                  (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = cl.id AND e.status = 'active') as student_count
           FROM classes cl
           JOIN courses c ON c.id = cl.course_id
           ORDER BY cl.id ASC`
        )
        .all();

  const classIds = (classes as Array<{ id: number }>).map((c) => c.id);
  const placeholders = classIds.length ? classIds.map(() => "?").join(",") : "-1";

  const students = classIds.length
    ? await db
        .prepare(
          `SELECT DISTINCT e.class_id, cl.name as class_name,
                  u.id as student_id, u.full_name, u.email, u.country, u.avatar_initials
           FROM enrollments e
           JOIN users u ON u.id = e.student_id
           JOIN classes cl ON cl.id = e.class_id
           WHERE e.class_id IN (${placeholders}) AND e.status = 'active'
           ORDER BY u.full_name ASC`
        )
        .all(...classIds)
    : [];

  const recentProgress = classIds.length
    ? await db
        .prepare(
          `SELECT p.*, u.full_name as student_name, cl.name as class_name
           FROM quran_progress p
           JOIN users u ON u.id = p.student_id
           JOIN classes cl ON cl.id = p.class_id
           WHERE p.class_id IN (${placeholders})
           ORDER BY p.record_date DESC, p.id DESC LIMIT 40`
        )
        .all(...classIds)
    : [];

  const recentAttendance = classIds.length
    ? await db
        .prepare(
          `SELECT a.*, u.full_name as student_name, cl.name as class_name
           FROM attendance a
           JOIN users u ON u.id = a.student_id
           JOIN classes cl ON cl.id = a.class_id
           WHERE a.class_id IN (${placeholders})
           ORDER BY a.date DESC, a.id DESC LIMIT 50`
        )
        .all(...classIds)
    : [];

  const assignments = classIds.length
    ? await db
        .prepare(
          `SELECT a.*, cl.name as class_name,
                  (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) as submission_count
           FROM assignments a
           JOIN classes cl ON cl.id = a.class_id
           WHERE a.class_id IN (${placeholders})
           ORDER BY a.created_at DESC`
        )
        .all(...classIds)
    : [];

  const submissions = classIds.length
    ? await db
        .prepare(
          `SELECT s.*, a.title as assignment_title, a.max_marks, u.full_name as student_name, cl.name as class_name
           FROM submissions s
           JOIN assignments a ON a.id = s.assignment_id
           JOIN classes cl ON cl.id = a.class_id
           JOIN users u ON u.id = s.student_id
           WHERE a.class_id IN (${placeholders})
           ORDER BY s.submitted_at DESC`
        )
        .all(...classIds)
    : [];

  const announcements = await db
    .prepare(
      `SELECT * FROM announcements WHERE audience IN ('all', 'teachers') ORDER BY is_pinned DESC, created_at DESC LIMIT 6`
    )
    .all();

  const notifications = await db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 15")
    .all(auth.user.id);

  const recentActivities = isTeacher
    ? await db
        .prepare(
          `SELECT id, action, entity_type, details, created_at
           FROM audit_logs
           WHERE user_id = ?
           ORDER BY created_at DESC, id DESC LIMIT 20`
        )
        .all(auth.user.id)
    : await db
        .prepare(
          `SELECT id, action, entity_type, details, created_at
           FROM audit_logs
           ORDER BY created_at DESC, id DESC LIMIT 20`
        )
        .all();

  const uniqueStudents = new Set((students as Array<{ student_id: number }>).map((s) => s.student_id)).size;
  const pendingGrading = (submissions as Array<{ status: string }>).filter((s) => s.status === "submitted").length;

  return NextResponse.json({
    kpis: {
      classesCount: classes.length,
      studentsCount: uniqueStudents,
      pendingGrading,
      progressEntries: recentProgress.length,
    },
    classes,
    students,
    recentProgress,
    recentAttendance,
    assignments,
    submissions,
    announcements,
    notifications,
    recentActivities,
  });
}
