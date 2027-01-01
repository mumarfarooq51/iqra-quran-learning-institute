import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getInstitutionSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  const settings = await getInstitutionSettings();
  const courses = await db
    .prepare("SELECT * FROM courses WHERE is_active = 1 AND status = 'published' ORDER BY is_featured DESC, id ASC")
    .all();
  const teachers = await db
    .prepare(
      "SELECT id, full_name, bio, specialization, country, avatar_initials FROM users WHERE role = 'teacher' AND is_active = 1 ORDER BY id ASC"
    )
    .all();
  const announcements = await db
    .prepare(
      "SELECT id, title_en, title_ur, title_ar, body_en, body_ur, body_ar, is_pinned, created_at FROM announcements WHERE audience IN ('all', 'public') ORDER BY is_pinned DESC, created_at DESC LIMIT 4"
    )
    .all();
  const studentCount = (
    await db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND is_active = 1").get() as { c: number }
  ).c;
  const teacherCount = (
    await db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'teacher' AND is_active = 1").get() as { c: number }
  ).c;
  const courseCount = courses.length;

  return NextResponse.json(
    {
      settings,
      courses,
      teachers,
      announcements,
      stats: { studentCount, teacherCount, courseCount },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
