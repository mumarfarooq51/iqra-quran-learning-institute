import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";

export async function GET(req: Request) {
  const auth = await requireApiAuth(["parent", "super_admin", "admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const settings = await getInstitutionSettings();

  const children = await db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.avatar_initials, u.country, ps.relationship
       FROM parent_student ps
       JOIN users u ON u.id = ps.student_id
       WHERE ps.parent_id = ?
       ORDER BY u.full_name ASC`
    )
    .all(auth.user.id) as Array<{ id: number; full_name: string }>;

  if (children.length === 0) {
    return NextResponse.json({ settings, children: [], selectedChild: null });
  }

  const { searchParams } = new URL(req.url);
  const rawChildId = searchParams.get("childId");
  const requestedId = rawChildId ? Number(rawChildId) : NaN;
  if (rawChildId && (!Number.isInteger(requestedId) || !children.some((c) => c.id === requestedId))) {
    return NextResponse.json(
      { error: "Forbidden: you can only access records for your own linked children." },
      { status: 403 }
    );
  }
  const activeChildId = Number.isInteger(requestedId) ? requestedId : children[0].id;

  const enrollments = await db
    .prepare(
      `SELECT e.*, c.title_en, c.title_ur, c.title_ar, c.category,
              cl.name as class_name, cl.schedule_days, cl.schedule_time, cl.timezone, cl.meeting_link,
              u.id as teacher_id, u.full_name as teacher_name, u.email as teacher_email
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN classes cl ON cl.id = e.class_id
       LEFT JOIN users u ON u.id = cl.teacher_id
       WHERE e.student_id = ?`
    )
    .all(activeChildId);

  const attendance = await db
    .prepare(
      `SELECT a.*, cl.name as class_name
       FROM attendance a
       JOIN classes cl ON cl.id = a.class_id
       WHERE a.student_id = ?
       ORDER BY a.date DESC LIMIT 40`
    )
    .all(activeChildId) as Array<{ status: string }>;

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
       ORDER BY p.record_date DESC, p.id DESC LIMIT 40`
    )
    .all(activeChildId);

  const assignments = await db
    .prepare(
      `SELECT a.*, cl.name as class_name, s.marks, s.feedback, s.status as submission_status, s.submitted_at
       FROM assignments a
       JOIN classes cl ON cl.id = a.class_id
       JOIN enrollments e ON e.class_id = a.class_id AND e.student_id = ?
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ?
       ORDER BY a.due_date DESC`
    )
    .all(activeChildId, activeChildId);

  const invoices = await db
    .prepare(
      `SELECT i.*, c.title_en as course_title
       FROM invoices i
       LEFT JOIN courses c ON c.id = i.course_id
       WHERE i.student_id = ?
       ORDER BY i.created_at DESC`
    )
    .all(activeChildId) as Array<{ total_amount: number; paid_amount: number; status: string }>;

  const payments = await db
    .prepare(
      `SELECT p.*, i.invoice_number, i.billing_month
       FROM payments p
       JOIN invoices i ON i.id = p.invoice_id
       WHERE p.student_id = ?
       ORDER BY p.payment_date DESC`
    )
    .all(activeChildId);

  const certificates = await db
    .prepare(
      `SELECT cert.*, c.title_en as course_title
       FROM certificates cert
       LEFT JOIN courses c ON c.id = cert.course_id
       WHERE cert.student_id = ?`
    )
    .all(activeChildId);

  const announcements = await db
    .prepare(
      `SELECT * FROM announcements WHERE audience IN ('all', 'parents') ORDER BY is_pinned DESC, created_at DESC LIMIT 6`
    )
    .all();

  const notifications = await db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 15")
    .all(auth.user.id);

  const recentActivities = await db
    .prepare(
      `SELECT id, action, entity_type, details, created_at
       FROM audit_logs
       WHERE user_id = ? OR user_id = ?
       ORDER BY created_at DESC, id DESC LIMIT 15`
    )
    .all(auth.user.id, activeChildId);

  const feeBalance = invoices
    .filter((i) => i.status !== "cancelled")
    .reduce((sum, i) => sum + Math.max(0, i.total_amount - i.paid_amount), 0);

  return NextResponse.json({
    settings,
    children,
    selectedChildId: activeChildId,
    kpis: {
      attendanceRate,
      progressCount: progress.length,
      coursesCount: enrollments.length,
      feeBalance,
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
  });
}
