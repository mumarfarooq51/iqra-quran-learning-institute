import { NextResponse } from "next/server";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";

export async function GET() {
  const auth = await requireApiAuth(["admin", "super_admin", "department_head"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const settings = await getInstitutionSettings();

  const users = await db
    .prepare(
      `SELECT id, email, username, full_name, role, phone, gender, country, preferred_lang,
              is_active, account_status, rejection_reason, avatar_initials, specialization, created_at
       FROM users ORDER BY created_at DESC`
    )
    .all() as Array<{ role: string; is_active: number; account_status?: string }>;

  const parentLinks = await db
    .prepare(
      `SELECT ps.id, ps.parent_id, ps.student_id, ps.relationship,
              p.full_name as parent_name, s.full_name as student_name
       FROM parent_student ps
       JOIN users p ON p.id = ps.parent_id
       JOIN users s ON s.id = ps.student_id`
    )
    .all();

  const courses = toPlain(await db.prepare("SELECT * FROM courses ORDER BY id ASC").all());
  const classes = await db
    .prepare(
      `SELECT cl.*, c.title_en as course_title, u.full_name as teacher_name,
              (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = cl.id AND e.status = 'active') as enrolled_count
       FROM classes cl
       JOIN courses c ON c.id = cl.course_id
       LEFT JOIN users u ON u.id = cl.teacher_id
       ORDER BY cl.id ASC`
    )
    .all();

  const admissions = await db
    .prepare(
      `SELECT a.*, c.title_en as course_title
       FROM admissions a
       LEFT JOIN courses c ON c.id = a.course_id
       ORDER BY CASE WHEN a.status IN ('PENDING_REVIEW', 'pending') THEN 0 ELSE 1 END, a.created_at DESC`
    )
    .all() as Array<{ status: string }>;

  const announcements = await db
    .prepare("SELECT * FROM announcements ORDER BY is_pinned DESC, created_at DESC")
    .all();

  const inquiries = await db
    .prepare("SELECT * FROM inquiries ORDER BY CASE WHEN status = 'new' THEN 0 ELSE 1 END, created_at DESC")
    .all() as Array<{ status: string }>;

  const attStats = await db
    .prepare(
      `SELECT status, COUNT(*) as count FROM attendance GROUP BY status`
    )
    .all() as Array<{ status: string; count: number }>;

  const totalAtt = attStats.reduce((sum, r) => sum + r.count, 0);
  const presentAtt = attStats
    .filter((r) => r.status === "present" || r.status === "late")
    .reduce((sum, r) => sum + r.count, 0);
  const attendanceRate = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

  const finSummary = await db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) as billed,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN paid_amount ELSE 0 END), 0) as collected
       FROM invoices`
    )
    .get() as { billed: number; collected: number };

  const roleCounts = users.reduce<Record<string, number>>((acc, u) => {
    acc[u.role] = (acc[u.role] || 0) + 1;
    return acc;
  }, {});

  const auditLogs =
    auth.user.role === "super_admin"
      ? await db.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT 100").all()
      : [];

  return NextResponse.json({
    settings,
    kpis: {
      totalStudents: roleCounts.student || 0,
      totalTeachers: roleCounts.teacher || 0,
      totalParents: roleCounts.parent || 0,
      totalCourses: courses.length,
      totalClasses: classes.length,
      pendingAdmissions: admissions.filter((a) => a.status === "PENDING_REVIEW" || a.status === "pending").length,
      openInquiries: inquiries.filter((i) => i.status !== "resolved").length,
      attendanceRate,
      billedRevenue: finSummary.billed,
      collectedRevenue: finSummary.collected,
    },
    roleDistribution: Object.entries(roleCounts).map(([role, count]) => ({ role, count })),
    attendanceBreakdown: attStats,
    users,
    parentLinks,
    courses,
    classes,
    admissions,
    announcements,
    inquiries,
    auditLogs,
  });
}
