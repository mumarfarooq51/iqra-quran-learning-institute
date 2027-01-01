import { NextResponse } from "next/server";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  try {
    const db = await getDb();
    const [settings, courses, admissions, announcements, inquiries, auditLogs] = await Promise.all([
      getInstitutionSettings(),
      db.prepare("SELECT * FROM courses ORDER BY id ASC").all(),
      db
        .prepare(
          `SELECT a.*, COALESCE(NULLIF(a.desired_course, ''), c.title_en) as course_title
           FROM admissions a
           LEFT JOIN courses c ON c.id = a.course_id
           ORDER BY CASE WHEN a.status IN ('PENDING_REVIEW', 'pending') THEN 0 ELSE 1 END, a.created_at DESC, a.id DESC`
        )
        .all() as Promise<Array<Record<string, unknown>>>,
      db.prepare("SELECT * FROM announcements ORDER BY is_pinned DESC, created_at DESC").all(),
      db
        .prepare("SELECT * FROM inquiries ORDER BY CASE WHEN status = 'new' THEN 0 ELSE 1 END, created_at DESC")
        .all() as Promise<Array<Record<string, unknown>>>,
      db.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT 100").all(),
    ]);

    const statusOf = (a: Record<string, unknown>) => String(a.status || "").toUpperCase();
    const pendingAdmissions = admissions.filter(
      (a) => statusOf(a) === "PENDING_REVIEW" || statusOf(a) === "PENDING"
    ).length;
    const approvedAdmissions = admissions.filter((a) => statusOf(a) === "APPROVED").length;
    const rejectedAdmissions = admissions.filter((a) => statusOf(a) === "REJECTED").length;
    const publishedCourses = (courses as Array<Record<string, unknown>>).filter(
      (c) => String(c.status || "published") === "published" && Number(c.is_active) === 1
    ).length;

    return NextResponse.json(
      {
        settings,
        kpis: {
          totalAdmissions: admissions.length,
          pendingAdmissions,
          approvedAdmissions,
          rejectedAdmissions,
          totalCourses: courses.length,
          publishedCourses,
          openInquiries: inquiries.filter((i) => String(i.status) !== "resolved").length,
        },
        courses: toPlain(courses),
        admissions: toPlain(admissions),
        announcements: toPlain(announcements),
        inquiries: toPlain(inquiries),
        auditLogs: toPlain(auditLogs),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[admin/overview] Failed to load dashboard overview:", err);
    return NextResponse.json(
      { error: "Unable to load Super Admin Dashboard data." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
