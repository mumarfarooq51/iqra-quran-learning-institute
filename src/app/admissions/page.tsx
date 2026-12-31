import { getDb } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";
import { AdmissionsClient } from "@/components/public/AdmissionsClient";
import type { Course } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>;
}) {
  const sp = await searchParams;
  const db = await getDb();
  const user = await getSessionUser();
  const settings = await getInstitutionSettings();
  const courses = (
    await db.prepare("SELECT * FROM courses WHERE is_active = 1 AND status = 'published' ORDER BY id ASC").all()
  ).map((r) => ({ ...r })) as unknown as Course[];

  return (
    <AdmissionsClient
      user={user}
      settings={settings}
      courses={courses}
      defaultCourseId={sp.courseId ? Number(sp.courseId) : undefined}
    />
  );
}
