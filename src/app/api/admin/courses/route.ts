import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const MAX_MEDIA_URL_LEN = 5_000_000; // supports Vercel base64 data URLs up to ~3 MB files

const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v === null ? undefined : v),
    z.string().max(max).optional()
  );

const fullCourseSchema = z.object({
  type: z.literal("course").optional().default("course"),
  code: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v === null ? undefined : v),
    z.string().min(2, "Course code must be at least 2 characters (or leave blank for auto).").max(24).optional()
  ),
  titleEn: z.string().trim().min(2, "Course title (English) must be at least 2 characters.").max(160),
  titleUr: z.string().max(160).optional().nullable(),
  titleAr: z.string().max(160).optional().nullable(),
  slug: optionalText(160).nullable(),
  thumbnailUrl: z.string().max(MAX_MEDIA_URL_LEN, "Thumbnail URL or image is too large.").optional().nullable(),
  descriptionEn: z.string().trim().min(5, "Description (English) must be at least 5 characters.").max(3000),
  descriptionUr: z.string().max(3000).optional().nullable(),
  descriptionAr: z.string().max(3000).optional().nullable(),
  department: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || "Quran Studies" : "Quran Studies"),
    z.string().min(2).max(100)
  ),
  category: z
    .enum(["qaida", "nazra", "hifz", "tajweed", "arabic", "islamic_studies", "tafseer"])
    .default("nazra"),
  level: z
    .enum(["beginner", "intermediate", "advanced", "all_levels"])
    .default("beginner"),
  assignedTeacherId: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.coerce.number().int().positive().nullable().optional()
  ),
  durationMonths: z.coerce.number().int().min(1).max(60).optional().default(6),
  durationLabel: z.string().max(80).optional().nullable(),
  sessionsPerWeek: z.coerce.number().int().min(1).max(7).optional().default(5),
  startDate: z.string().max(30).optional().nullable(),
  endDate: z.string().max(30).optional().nullable(),
  monthlyFee: z.coerce.number().min(0).max(1_000_000).optional().default(0),
  isFree: z.boolean().optional().default(false),
  maxStudents: z.coerce.number().int().min(1).max(5000).optional().default(50),
  requirements: z.string().max(2000).optional().nullable(),
  learningOutcomes: z.string().max(2000).optional().nullable(),
  courseLanguage: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || "English / Urdu / Arabic" : "English / Urdu / Arabic"),
    z.string().max(100)
  ),
  status: z.enum(["draft", "published", "archived"]).optional().default("published"),
});

const classSchema = z.object({
  type: z.literal("class"),
  courseId: z.coerce.number().int().positive(),
  teacherId: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().min(3).max(120),
  scheduleDays: z.string().min(2).max(60),
  scheduleTime: z.string().min(2).max(40),
  timezone: z.string().max(30).default("PKT"),
  meetingLink: z.string().max(300).optional().nullable(),
  maxStudents: z.coerce.number().int().min(1).max(200).default(15),
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function GET(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const { searchParams } = new URL(req.url);

  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const department = searchParams.get("department") || "all";
  const category = searchParams.get("category") || "all";
  const teacherId = searchParams.get("teacherId") || "all";
  const status = searchParams.get("status") || "all";
  const pricing = searchParams.get("pricing") || "all";
  const sort = searchParams.get("sort") || "newest";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.max(1, Math.min(50, Number(searchParams.get("limit") || 10)));

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (search) {
    where.push(
      "(LOWER(c.title_en) LIKE ? OR LOWER(c.title_ur) LIKE ? OR LOWER(c.title_ar) LIKE ? OR LOWER(c.code) LIKE ? OR LOWER(c.slug) LIKE ?)"
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  if (department !== "all") {
    where.push("c.department = ?");
    params.push(department);
  }
  if (category !== "all") {
    where.push("c.category = ?");
    params.push(category);
  }
  if (teacherId !== "all" && Number(teacherId) > 0) {
    where.push("c.assigned_teacher_id = ?");
    params.push(Number(teacherId));
  }
  if (status !== "all") {
    where.push("c.status = ?");
    params.push(status);
  }
  if (pricing === "free") {
    where.push("c.is_free = 1");
  } else if (pricing === "paid") {
    where.push("c.is_free = 0");
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const orderSql =
    sort === "oldest"
      ? "ORDER BY c.id ASC"
      : sort === "title_asc"
        ? "ORDER BY c.title_en ASC"
        : sort === "price_asc"
          ? "ORDER BY c.monthly_fee ASC"
          : sort === "price_desc"
            ? "ORDER BY c.monthly_fee DESC"
            : sort === "enrollments"
              ? "ORDER BY enrollment_count DESC, c.id DESC"
              : "ORDER BY c.id DESC";

  const totalRow = await db
    .prepare(`SELECT COUNT(*) as total FROM courses c ${whereSql}`)
    .get(...params) as { total: number };
  const total = totalRow.total;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;

  const rows = await db
    .prepare(
      `SELECT c.*,
              u.full_name as teacher_name,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') as enrollment_count,
              (SELECT COUNT(*) FROM course_sections s WHERE s.course_id = c.id) as section_count,
              (SELECT COUNT(*) FROM course_lessons l WHERE l.course_id = c.id) as lesson_count
       FROM courses c
       LEFT JOIN users u ON u.id = c.assigned_teacher_id
       ${whereSql}
       ${orderSql}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const summary = await db
    .prepare(
      `SELECT
         COUNT(*) as totalCourses,
         SUM(CASE WHEN is_active = 1 AND status != 'archived' THEN 1 ELSE 0 END) as activeCourses,
         SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draftCourses,
         SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as publishedCourses,
         SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) as archivedCourses,
         SUM(CASE WHEN is_free = 1 THEN 1 ELSE 0 END) as freeCourses,
         SUM(CASE WHEN is_free = 0 THEN 1 ELSE 0 END) as paidCourses
       FROM courses`
    )
    .get() as Record<string, number>;

  const totalEnrollments = (
    await db.prepare("SELECT COUNT(*) as c FROM enrollments WHERE status = 'active'").get() as { c: number }
  ).c;

  const teachers = await db
    .prepare("SELECT id, full_name, specialization FROM users WHERE role = 'teacher' AND is_active = 1 ORDER BY full_name ASC")
    .all();

  const departments = (
    await db.prepare("SELECT DISTINCT department FROM courses WHERE department IS NOT NULL AND department != '' ORDER BY department ASC").all() as Array<{ department: string }>
  ).map((d) => d.department);

  return NextResponse.json({
    courses: toPlain(rows),
    pagination: { page, limit, total, totalPages },
    summary: {
      totalCourses: summary.totalCourses || 0,
      activeCourses: summary.activeCourses || 0,
      draftCourses: summary.draftCourses || 0,
      publishedCourses: summary.publishedCourses || 0,
      archivedCourses: summary.archivedCourses || 0,
      freeCourses: summary.freeCourses || 0,
      paidCourses: summary.paidCourses || 0,
      totalEnrollments,
    },
    teachers: toPlain(teachers),
    departments,
  });
}

export async function POST(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
  const db = await getDb();

  if (body?.type === "class") {
    const parsed = classSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid class details." }, { status: 400 });
    }
    const res = await db
      .prepare(
        `INSERT INTO classes (course_id, teacher_id, name, schedule_days, schedule_time, timezone, meeting_link, room_label, max_students, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Virtual Hall', ?, 'active')`
      )
      .run(
        parsed.data.courseId,
        parsed.data.teacherId || null,
        parsed.data.name.trim(),
        parsed.data.scheduleDays.trim(),
        parsed.data.scheduleTime.trim(),
        parsed.data.timezone,
        parsed.data.meetingLink?.trim() || null,
        parsed.data.maxStudents
      );

    await logAudit(
      auth.user,
      "CLASS_CREATED",
      "class",
      Number(res.lastInsertRowid),
      `Created class batch "${parsed.data.name}".`
    );
    return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
  }

  const parsed = fullCourseSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const fieldLabel = firstIssue?.path?.join(".") || "";
    const message = firstIssue
      ? `${firstIssue.message}${fieldLabel ? ` (${fieldLabel})` : ""}`
      : "Please check all required course fields.";
    return NextResponse.json(
      { error: message, details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const baseSlug = slugify(d.slug || d.titleEn) || `course-${Date.now()}`;
  let finalSlug = baseSlug;
  let slugCounter = 1;
  while (await db.prepare("SELECT id FROM courses WHERE slug = ?").get(finalSlug)) {
    slugCounter += 1;
    finalSlug = `${baseSlug}-${slugCounter}`;
  }

  const maxRow = (await db.prepare("SELECT COALESCE(MAX(id), 0) as maxId FROM courses").get()) as { maxId: number };
  const autoCode = `IQR-${600 + (maxRow?.maxId || 0) + 1}`;
  const cleanedCode = d.code ? d.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "") : "";
  const baseCode = cleanedCode.length >= 2 ? cleanedCode : autoCode;
  let finalCode = baseCode;
  let codeCounter = 1;
  while (await db.prepare("SELECT id FROM courses WHERE code = ?").get(finalCode)) {
    codeCounter += 1;
    finalCode = `${baseCode}-${codeCounter}`;
  }

  const fee = d.isFree ? 0 : d.monthlyFee;
  const isActive = d.status === "archived" ? 0 : 1;

  try {
    const res = await db
      .prepare(
        `INSERT INTO courses (
          code, slug, title_en, title_ur, title_ar,
          description_en, description_ur, description_ar,
          thumbnail_url, department, category, level,
          assigned_teacher_id, duration_months, duration_label, sessions_per_week,
          start_date, end_date, monthly_fee, is_free, max_students,
          requirements, learning_outcomes, course_language, status,
          syllabus_json, is_featured, is_active, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 1, ?, datetime('now'))`
      )
      .run(
        finalCode,
        finalSlug,
        d.titleEn.trim(),
        d.titleUr?.trim() || d.titleEn.trim(),
        d.titleAr?.trim() || d.titleEn.trim(),
        d.descriptionEn.trim(),
        d.descriptionUr?.trim() || d.descriptionEn.trim(),
        d.descriptionAr?.trim() || d.descriptionEn.trim(),
        d.thumbnailUrl?.trim() || null,
        d.department.trim(),
        d.category,
        d.level,
        d.assignedTeacherId || null,
        d.durationMonths,
        d.durationLabel?.trim() || `${d.durationMonths} Months`,
        d.sessionsPerWeek,
        d.startDate?.trim() || null,
        d.endDate?.trim() || null,
        fee,
        d.isFree ? 1 : 0,
        d.maxStudents,
        d.requirements?.trim() || "",
        d.learningOutcomes?.trim() || "",
        d.courseLanguage.trim(),
        d.status,
        isActive
      );

    const newId = Number(res.lastInsertRowid);
    await logAudit(
      auth.user,
      "COURSE_CREATED",
      "course",
      newId,
      `Created course "${d.titleEn}" (${d.status}).`
    );

    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/admissions");
    return NextResponse.json({ ok: true, id: newId, slug: finalSlug, code: finalCode }, { status: 201 });
  } catch (err) {
    console.error("[courses/POST] Failed to create course:", err);
    return NextResponse.json(
      { error: "Unable to save course. Please try again." },
      { status: 500 }
    );
  }
}
