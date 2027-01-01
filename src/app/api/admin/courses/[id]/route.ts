import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const MAX_MEDIA_URL_LEN = 5_000_000; // supports Vercel base64 data URLs up to ~3 MB files

const patchSchema = z.object({
  action: z.enum(["update", "publish", "unpublish", "archive"]).optional().default("update"),
  code: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v === null ? undefined : v),
    z.string().min(2, "Course code must be at least 2 characters.").max(24).optional()
  ),
  titleEn: z.string().trim().min(2, "Course title (English) must be at least 2 characters.").max(160).optional(),
  titleUr: z.string().max(160).optional().nullable(),
  titleAr: z.string().max(160).optional().nullable(),
  slug: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v === null ? undefined : v),
    z.string().max(160).optional()
  ),
  thumbnailUrl: z.string().max(MAX_MEDIA_URL_LEN, "Thumbnail URL or image is too large.").optional().nullable(),
  descriptionEn: z.string().trim().min(5, "Description (English) must be at least 5 characters.").max(3000).optional(),
  descriptionUr: z.string().max(3000).optional().nullable(),
  descriptionAr: z.string().max(3000).optional().nullable(),
  department: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v),
    z.string().min(2).max(100).optional()
  ),
  category: z.enum(["qaida", "nazra", "hifz", "tajweed", "arabic", "islamic_studies", "tafseer"]).optional(),
  level: z.enum(["beginner", "intermediate", "advanced", "all_levels"]).optional(),
  assignedTeacherId: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.coerce.number().int().positive().nullable().optional()
  ),
  durationMonths: z.coerce.number().int().min(1).max(60).optional(),
  durationLabel: z.string().max(80).optional().nullable(),
  sessionsPerWeek: z.coerce.number().int().min(1).max(7).optional(),
  startDate: z.string().max(30).optional().nullable(),
  endDate: z.string().max(30).optional().nullable(),
  monthlyFee: z.coerce.number().min(0).max(1_000_000).optional(),
  isFree: z.boolean().optional(),
  maxStudents: z.coerce.number().int().min(1).max(5000).optional(),
  requirements: z.string().max(2000).optional().nullable(),
  learningOutcomes: z.string().max(2000).optional().nullable(),
  courseLanguage: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v),
    z.string().max(100).optional()
  ),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const courseId = Number(id);
  if (!courseId) return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });

  const db = await getDb();

  const course = await db
    .prepare(
      `SELECT c.*, u.full_name as teacher_name,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') as enrollment_count
       FROM courses c
       LEFT JOIN users u ON u.id = c.assigned_teacher_id
       WHERE c.id = ?`
    )
    .get(courseId);

  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const sections = await db
    .prepare("SELECT * FROM course_sections WHERE course_id = ? ORDER BY sort_order ASC, id ASC")
    .all(courseId) as Array<Record<string, unknown>>;

  const lessons = await db
    .prepare("SELECT * FROM course_lessons WHERE course_id = ? ORDER BY sort_order ASC, id ASC")
    .all(courseId) as Array<Record<string, unknown>>;

  const sectionsWithLessons = sections.map((sec) => ({
    ...sec,
    lessons: lessons.filter((l) => l.section_id === sec.id),
  }));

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

  return NextResponse.json({
    course: toPlain(course),
    sections: toPlain(sectionsWithLessons),
    enrollments: toPlain(enrollments),
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const courseId = Number(id);
  if (!courseId) return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });

  const db = await getDb();
  const existing = await db.prepare("SELECT * FROM courses WHERE id = ?").get(courseId) as Record<string, unknown> | undefined;
  if (!existing) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const fieldLabel = firstIssue?.path?.join(".") || "";
    const message = firstIssue
      ? `${firstIssue.message}${fieldLabel ? ` (${fieldLabel})` : ""}`
      : "Invalid update payload.";
    return NextResponse.json({ error: message, details: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;

  if (d.action === "publish") {
    await db.prepare("UPDATE courses SET status = 'published', is_active = 1, updated_at = datetime('now') WHERE id = ?").run(courseId);
    await logAudit(auth.user, "COURSE_PUBLISHED", "course", courseId, `Published course "${existing.title_en}".`);
    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/admissions");
    return NextResponse.json({ ok: true, status: "published" });
  }
  if (d.action === "unpublish") {
    await db.prepare("UPDATE courses SET status = 'draft', is_active = 1, updated_at = datetime('now') WHERE id = ?").run(courseId);
    await logAudit(auth.user, "COURSE_UNPUBLISHED", "course", courseId, `Unpublished course "${existing.title_en}" to draft.`);
    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/admissions");
    return NextResponse.json({ ok: true, status: "draft" });
  }
  if (d.action === "archive") {
    await db.prepare("UPDATE courses SET status = 'archived', is_active = 0, updated_at = datetime('now') WHERE id = ?").run(courseId);
    await logAudit(auth.user, "COURSE_ARCHIVED", "course", courseId, `Archived course "${existing.title_en}".`);
    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/admissions");
    return NextResponse.json({ ok: true, status: "archived" });
  }

  // Full update
  let nextSlug = String(existing.slug);
  if (d.slug && slugify(d.slug) && slugify(d.slug) !== existing.slug) {
    const candidate = slugify(d.slug);
    const conflict = await db.prepare("SELECT id FROM courses WHERE slug = ? AND id != ?").get(candidate, courseId);
    if (conflict) {
      return NextResponse.json({ error: "This course slug is already in use." }, { status: 409 });
    }
    nextSlug = candidate;
  }

  // Check duplicate course code on edit
  let nextCode = String(existing.code);
  if (d.code) {
    const candidateCode = d.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
    if (candidateCode.length >= 2 && candidateCode !== existing.code) {
      const codeConflict = await db
        .prepare("SELECT id FROM courses WHERE code = ? AND id != ?")
        .get(candidateCode, courseId);
      if (codeConflict) {
        return NextResponse.json({ error: `Course code "${candidateCode}" is already in use.` }, { status: 409 });
      }
      nextCode = candidateCode;
    }
  }

  const nextIsFree = d.isFree !== undefined ? (d.isFree ? 1 : 0) : Number(existing.is_free || 0);
  const nextFee = nextIsFree === 1 ? 0 : d.monthlyFee !== undefined ? d.monthlyFee : Number(existing.monthly_fee);
  const nextStatus = d.status || String(existing.status || "published");
  const nextActive = nextStatus === "archived" ? 0 : 1;

  await db.prepare(
    `UPDATE courses SET
      code = ?,
      slug = ?,
      title_en = ?,
      title_ur = ?,
      title_ar = ?,
      thumbnail_url = ?,
      description_en = ?,
      description_ur = ?,
      description_ar = ?,
      department = ?,
      category = ?,
      level = ?,
      assigned_teacher_id = ?,
      duration_months = ?,
      duration_label = ?,
      sessions_per_week = ?,
      start_date = ?,
      end_date = ?,
      monthly_fee = ?,
      is_free = ?,
      max_students = ?,
      requirements = ?,
      learning_outcomes = ?,
      course_language = ?,
      status = ?,
      is_active = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    nextCode,
    nextSlug,
    d.titleEn !== undefined ? d.titleEn.trim() : String(existing.title_en),
    d.titleUr !== undefined ? (d.titleUr?.trim() || String(existing.title_en)) : String(existing.title_ur),
    d.titleAr !== undefined ? (d.titleAr?.trim() || String(existing.title_en)) : String(existing.title_ar),
    d.thumbnailUrl !== undefined ? (d.thumbnailUrl?.trim() || null) : (existing.thumbnail_url as string | null),
    d.descriptionEn !== undefined ? d.descriptionEn.trim() : String(existing.description_en),
    d.descriptionUr !== undefined ? (d.descriptionUr?.trim() || String(existing.description_en)) : String(existing.description_ur),
    d.descriptionAr !== undefined ? (d.descriptionAr?.trim() || String(existing.description_en)) : String(existing.description_ar),
    d.department !== undefined ? d.department.trim() : String(existing.department || "Quran Studies"),
    d.category || String(existing.category),
    d.level || String(existing.level),
    d.assignedTeacherId !== undefined ? (d.assignedTeacherId || null) : (existing.assigned_teacher_id as number | null),
    d.durationMonths !== undefined ? d.durationMonths : Number(existing.duration_months),
    d.durationLabel !== undefined ? (d.durationLabel?.trim() || `${d.durationMonths || existing.duration_months} Months`) : String(existing.duration_label || "6 Months"),
    d.sessionsPerWeek !== undefined ? d.sessionsPerWeek : Number(existing.sessions_per_week),
    d.startDate !== undefined ? (d.startDate?.trim() || null) : (existing.start_date as string | null),
    d.endDate !== undefined ? (d.endDate?.trim() || null) : (existing.end_date as string | null),
    nextFee,
    nextIsFree,
    d.maxStudents !== undefined ? d.maxStudents : Number(existing.max_students || 50),
    d.requirements !== undefined ? (d.requirements?.trim() || "") : String(existing.requirements || ""),
    d.learningOutcomes !== undefined ? (d.learningOutcomes?.trim() || "") : String(existing.learning_outcomes || ""),
    d.courseLanguage !== undefined ? d.courseLanguage.trim() : String(existing.course_language || "English / Urdu / Arabic"),
    nextStatus,
    nextActive,
    courseId
  );

  await logAudit(auth.user, "COURSE_UPDATED", "course", courseId, `Updated course "${d.titleEn || existing.title_en}".`);
  revalidatePath("/");
  revalidatePath("/courses");
  revalidatePath("/admissions");
  return NextResponse.json({ ok: true, slug: nextSlug });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const courseId = Number(id);
  if (!courseId) return NextResponse.json({ error: "Invalid course ID" }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const force = searchParams.get("force") === "1";

  const db = await getDb();

  const course = await db.prepare("SELECT id, title_en FROM courses WHERE id = ?").get(courseId) as { id: number; title_en: string } | undefined;
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const activeEnrollments = (
    await db.prepare("SELECT COUNT(*) as c FROM enrollments WHERE course_id = ? AND status = 'active'").get(courseId) as { c: number }
  ).c;

  if (activeEnrollments > 0 && !force) {
    return NextResponse.json(
      {
        error: `Cannot delete "${course.title_en}" because it has ${activeEnrollments} active enrollment(s). You can archive it safely or force delete it permanently.`,
        canArchive: true,
        activeEnrollments,
      },
      { status: 409 }
    );
  }

  // Explicitly clear dependent rows to guarantee clean deletion on libSQL/SQLite
  await db.prepare("DELETE FROM enrollments WHERE course_id = ?").run(courseId);
  await db.prepare("DELETE FROM classes WHERE course_id = ?").run(courseId);
  await db.prepare("DELETE FROM course_lessons WHERE course_id = ?").run(courseId);
  await db.prepare("DELETE FROM course_sections WHERE course_id = ?").run(courseId);
  await db.prepare("UPDATE admissions SET course_id = NULL WHERE course_id = ?").run(courseId);
  await db.prepare("DELETE FROM courses WHERE id = ?").run(courseId);

  await logAudit(
    auth.user,
    "COURSE_DELETED",
    "course",
    courseId,
    `Deleted course "${course.title_en}"${force ? " (force)" : ""}.`
  );
  revalidatePath("/");
  revalidatePath("/courses");
  revalidatePath("/admissions");
  return NextResponse.json({ ok: true });
}
