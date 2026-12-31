import { getDb } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";
import { HomeClient } from "@/components/public/HomeClient";
import type { Course } from "@/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = await getDb();
  const user = await getSessionUser();
  const settings = await getInstitutionSettings();

  const courses = (
    await db.prepare("SELECT * FROM courses WHERE is_active = 1 AND status = 'published' ORDER BY is_featured DESC, id ASC").all()
  ).map((r) => ({ ...r })) as unknown as Course[];

  const teachers = (
    await db
      .prepare(
        "SELECT id, full_name, bio, specialization, country, avatar_initials FROM users WHERE role = 'teacher' AND is_active = 1 ORDER BY id ASC"
      )
      .all()
  ).map((r) => ({ ...r })) as Array<{
    id: number;
    full_name: string;
    bio: string | null;
    specialization: string | null;
    country: string | null;
    avatar_initials: string;
  }>;

  const announcements = (
    await db
      .prepare(
        "SELECT id, title_en, title_ur, title_ar, body_en, body_ur, body_ar, is_pinned, created_at FROM announcements WHERE audience IN ('all', 'public') ORDER BY is_pinned DESC, created_at DESC LIMIT 4"
      )
      .all()
  ).map((r) => ({ ...r })) as Array<{
    id: number;
    title_en: string;
    title_ur: string;
    title_ar: string;
    body_en: string;
    body_ur: string;
    body_ar: string;
    is_pinned: number;
    created_at: string;
  }>;

  const studentCount = (
    await db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND is_active = 1").get() as { c: number }
  ).c;
  const teacherCount = teachers.length;
  const courseCount = courses.length;

  return (
    <HomeClient
      user={user}
      settings={settings}
      courses={courses}
      teachers={teachers}
      announcements={announcements}
      stats={{ studentCount, teacherCount, courseCount }}
    />
  );
}
