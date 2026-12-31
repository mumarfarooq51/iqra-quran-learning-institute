import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";

export async function GET() {
  const auth = await requireApiAuth(["student", "librarian", "super_admin", "admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const studentId = auth.user.id;
  const settings = await getInstitutionSettings();

  const enrollments = await db
    .prepare(
      `SELECT e.id, e.enrolled_at, e.status,
              c.id as course_id, c.code, c.title_en, c.title_ur, c.title_ar, c.category, c.level, c.duration_months, c.monthly_fee, c.syllabus_json,
              cl.id as class_id, cl.name as class_name, cl.schedule_days, cl.schedule_time, cl.timezone, cl.meeting_link, cl.room_label,
              u.full_name as teacher_name, u.specialization as teacher_specialization, u.email as teacher_email
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN classes cl ON cl.id = e.class_id
       LEFT JOIN users u ON u.id = cl.teacher_id
       WHERE e.student_id = ?
       ORDER BY e.enrolled_at DESC`
    )
    .all(studentId);

  const attendance = await db
    .prepare(
      `SELECT a.*, cl.name as class_name
       FROM attendance a
       JOIN classes cl ON cl.id = a.class_id
       WHERE a.student_id = ?
       ORDER BY a.date DESC LIMIT 60`
    )
    .all(studentId) as Array<{ status: string }>;

  const totalAtt = attendance.length;
  const presentAtt = attendance.filter((a) => a.status === "present" || a.status === "late").length;
  const attendanceRate = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

  const progress = await db
    .prepare(
      `SELECT p.*, cl.name as class_name, u.full_name as teacher_name
       FROM quran_progress p
       JOIN classes cl ON cl.id = p.class_id
       LEFT JOIN users u ON u.id = p.teacher_id
       WHERE p.student_id = ?
       ORDER BY p.record_date DESC, p.id DESC LIMIT 50`
    )
    .all(studentId);

  const assignments = await db
    .prepare(
      `SELECT a.*, cl.name as class_name,
              s.id as submission_id, s.content as submission_content, s.submitted_at, s.marks, s.feedback, s.status as submission_status
       FROM assignments a
       JOIN classes cl ON cl.id = a.class_id
       JOIN enrollments e ON e.class_id = a.class_id AND e.student_id = ?
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ?
       ORDER BY a.due_date DESC`
    )
    .all(studentId, studentId);

  const invoices = await db
    .prepare(
      `SELECT i.*, c.title_en as course_title
       FROM invoices i
       LEFT JOIN courses c ON c.id = i.course_id
       WHERE i.student_id = ?
       ORDER BY i.created_at DESC`
    )
    .all(studentId) as Array<{ total_amount: number; paid_amount: number; status: string }>;

  const payments = await db
    .prepare(
      `SELECT p.*, i.invoice_number, i.billing_month
       FROM payments p
       JOIN invoices i ON i.id = p.invoice_id
       WHERE p.student_id = ?
       ORDER BY p.payment_date DESC`
    )
    .all(studentId);

  const certificates = await db
    .prepare(
      `SELECT cert.*, c.title_en as course_title
       FROM certificates cert
       LEFT JOIN courses c ON c.id = cert.course_id
       WHERE cert.student_id = ?
       ORDER BY cert.issue_date DESC`
    )
    .all(studentId);

  const announcements = await db
    .prepare(
      `SELECT * FROM announcements
       WHERE audience IN ('all', 'students')
       ORDER BY is_pinned DESC, created_at DESC LIMIT 8`
    )
    .all();

  const courseIds = (enrollments as Array<{ course_id: number }>).map((e) => e.course_id);
  const uniqueCourseIds = Array.from(new Set(courseIds));
  let studyMaterials: Array<Record<string, unknown>> = [];
  if (uniqueCourseIds.length > 0) {
    const ph = uniqueCourseIds.map(() => "?").join(",");
    const sections = await db
      .prepare(
        `SELECT s.*, c.title_en as course_title
         FROM course_sections s
         JOIN courses c ON c.id = s.course_id
         WHERE s.course_id IN (${ph})
         ORDER BY s.course_id ASC, s.sort_order ASC, s.id ASC`
      )
      .all(...uniqueCourseIds) as Array<Record<string, unknown>>;
    const lessons = await db
      .prepare(
        `SELECT * FROM course_lessons
         WHERE course_id IN (${ph})
         ORDER BY sort_order ASC, id ASC`
      )
      .all(...uniqueCourseIds) as Array<Record<string, unknown>>;
    studyMaterials = sections.map((sec) => ({
      ...sec,
      lessons: lessons.filter((l) => l.section_id === sec.id),
    }));
  }

  const notifications = await db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 15")
    .all(studentId);

  const recentActivities = await db
    .prepare(
      `SELECT id, action, entity_type, details, created_at
       FROM audit_logs
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC LIMIT 15`
    )
    .all(studentId);

  const pendingBalance = invoices
    .filter((i) => i.status !== "cancelled")
    .reduce((sum, i) => sum + Math.max(0, i.total_amount - i.paid_amount), 0);

  return NextResponse.json({
    settings,
    kpis: {
      activeCourses: enrollments.length,
      attendanceRate,
      progressEntries: progress.length,
      pendingBalance,
      certificatesCount: certificates.length,
    },
    enrollments,
    attendance,
    progress,
    assignments,
    invoices,
    payments,
    certificates,
    announcements,
    notifications,
    recentActivities,
    studyMaterials,
  });
}
