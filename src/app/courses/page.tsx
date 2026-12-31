import { getDb, toPlain } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";
import { CoursesClient } from "@/components/public/CoursesClient";
import type { Course } from "@/types";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const db = await getDb();
  const user = await getSessionUser();
  const settings = await getInstitutionSettings();
  const courses = toPlain(
    await db
      .prepare(
        `SELECT c.*, u.full_name as teacher_name,
                (SELECT COUNT(*) FROM course_lessons l WHERE l.course_id = c.id) as lesson_count,
                (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') as enrollment_count
         FROM courses c
         LEFT JOIN users u ON u.id = c.assigned_teacher_id
         WHERE c.is_active = 1 AND c.status = 'published'
         ORDER BY c.is_featured DESC, c.id DESC`
      )
      .all()
  ) as unknown as Course[];

  return <CoursesClient user={user} settings={settings} courses={courses} />;
}
