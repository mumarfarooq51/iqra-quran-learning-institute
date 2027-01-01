import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

async function canManageCourse(role: string, userId: number, courseId: number): Promise<boolean> {
  if (role === "admin" || role === "super_admin" || role === "department_head") return true;
  if (role === "teacher") {
    const db = await getDb();
    const row = await db
      .prepare(
        `SELECT 1 FROM courses WHERE id = ? AND (assigned_teacher_id = ? OR EXISTS (SELECT 1 FROM classes cl WHERE cl.course_id = ? AND cl.teacher_id = ?))`
      )
      .get(courseId, userId, courseId, userId);
    return Boolean(row);
  }
  return false;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const courseId = Number((await context.params).id);
  if (!await canManageCourse(auth.user.role, auth.user.id, courseId)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const db = await getDb();
  const sections = await db
    .prepare("SELECT * FROM course_sections WHERE course_id = ? ORDER BY sort_order ASC, id ASC")
    .all(courseId) as Array<Record<string, unknown>>;
  const lessons = await db
    .prepare("SELECT * FROM course_lessons WHERE course_id = ? ORDER BY sort_order ASC, id ASC")
    .all(courseId) as Array<Record<string, unknown>>;

  return NextResponse.json({
    sections: toPlain(
      sections.map((s) => ({
        ...s,
        lessons: lessons.filter((l) => l.section_id === s.id),
      }))
    ),
  });
}

const sectionSchema = z.object({
  entity: z.literal("section"),
  title: z.string().min(2).max(160),
  sectionType: z.enum(["section", "module"]).default("module"),
  description: z.string().max(600).optional().nullable(),
});

const lessonSchema = z.object({
  entity: z.literal("lesson"),
  sectionId: z.coerce.number().int().positive(),
  title: z.string().trim().min(2, "Lesson title must be at least 2 characters.").max(180),
  lessonType: z.enum(["lesson", "video", "audio", "pdf", "document", "assignment", "quiz", "exam"]).default("lesson"),
  contentText: z.string().max(4000).optional().nullable(),
  resourceUrl: z.string().max(5_000_000, "Resource URL or file is too large.").optional().nullable(),
  durationMinutes: z.coerce.number().int().min(1).max(600).optional().nullable(),
  isPreview: z.boolean().optional().default(false),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const courseId = Number((await context.params).id);
  if (!await canManageCourse(auth.user.role, auth.user.id, courseId)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await req.json();
  const db = await getDb();

  if (body?.entity === "section") {
    const parsed = sectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid section details." },
        { status: 400 }
      );
    }
    const maxSort = (
      await db.prepare("SELECT COALESCE(MAX(sort_order), 0) as m FROM course_sections WHERE course_id = ?").get(courseId) as { m: number }
    ).m;
    const res = await db
      .prepare(
        "INSERT INTO course_sections (course_id, title, section_type, description, sort_order) VALUES (?, ?, ?, ?, ?)"
      )
      .run(courseId, parsed.data.title.trim(), parsed.data.sectionType, parsed.data.description?.trim() || null, maxSort + 1);
    await logAudit(auth.user, "SECTION_ADDED", "course_section", Number(res.lastInsertRowid), `Added ${parsed.data.sectionType} "${parsed.data.title}" to course #${courseId}.`);
    return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
  }

  if (body?.entity === "lesson") {
    const parsed = lessonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid lesson details." },
        { status: 400 }
      );
    }
    const maxSort = (
      await db.prepare("SELECT COALESCE(MAX(sort_order), 0) as m FROM course_lessons WHERE section_id = ?").get(parsed.data.sectionId) as { m: number }
    ).m;
    const res = await db
      .prepare(
        `INSERT INTO course_lessons (course_id, section_id, title, lesson_type, content_text, resource_url, duration_minutes, is_preview, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        courseId,
        parsed.data.sectionId,
        parsed.data.title.trim(),
        parsed.data.lessonType,
        parsed.data.contentText?.trim() || null,
        parsed.data.resourceUrl?.trim() || null,
        parsed.data.durationMinutes || null,
        parsed.data.isPreview ? 1 : 0,
        maxSort + 1
      );
    await logAudit(auth.user, "LESSON_ADDED", "course_lesson", Number(res.lastInsertRowid), `Added ${parsed.data.lessonType} "${parsed.data.title}" to course #${courseId}.`);
    return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
  }

  return NextResponse.json({ error: "Unknown content entity." }, { status: 400 });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const courseId = Number((await context.params).id);
  if (!await canManageCourse(auth.user.role, auth.user.id, courseId)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = (await req.json()) as {
    entity?: string;
    id?: number;
    action?: "update" | "move_up" | "move_down";
    title?: string;
    description?: string;
    sectionType?: "section" | "module";
    lessonType?: string;
    contentText?: string;
    resourceUrl?: string;
    durationMinutes?: number;
    isPreview?: boolean;
  };

  const db = await getDb();

  if (body.entity === "lesson" && body.id && (body.action === "move_up" || body.action === "move_down")) {
    const lesson = await db
      .prepare("SELECT id, section_id, sort_order FROM course_lessons WHERE id = ? AND course_id = ?")
      .get(body.id, courseId) as { id: number; section_id: number; sort_order: number } | undefined;
    if (!lesson) return NextResponse.json({ error: "Lesson not found." }, { status: 404 });

    const siblings = await db
      .prepare("SELECT id, sort_order FROM course_lessons WHERE section_id = ? ORDER BY sort_order ASC, id ASC")
      .all(lesson.section_id) as Array<{ id: number; sort_order: number }>;

    const idx = siblings.findIndex((s) => s.id === lesson.id);
    const swapIdx = body.action === "move_up" ? idx - 1 : idx + 1;
    if (idx >= 0 && swapIdx >= 0 && swapIdx < siblings.length) {
      const a = siblings[idx];
      const b = siblings[swapIdx];
      await db.prepare("UPDATE course_lessons SET sort_order = ? WHERE id = ?").run(swapIdx + 1, a.id);
      await db.prepare("UPDATE course_lessons SET sort_order = ? WHERE id = ?").run(idx + 1, b.id);
      for (let i = 0; i < siblings.length; i++) {
        if (i !== idx && i !== swapIdx) {
          await db.prepare("UPDATE course_lessons SET sort_order = ? WHERE id = ?").run(i + 1, siblings[i].id);
        }
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "lesson" && body.id) {
    await db.prepare(
      `UPDATE course_lessons
       SET title = COALESCE(?, title),
           lesson_type = COALESCE(?, lesson_type),
           content_text = COALESCE(?, content_text),
           resource_url = COALESCE(?, resource_url),
           duration_minutes = COALESCE(?, duration_minutes),
           is_preview = COALESCE(?, is_preview)
       WHERE id = ? AND course_id = ?`
    ).run(
      body.title?.trim() || null,
      body.lessonType || null,
      body.contentText !== undefined ? body.contentText : null,
      body.resourceUrl !== undefined ? body.resourceUrl : null,
      body.durationMinutes || null,
      body.isPreview !== undefined ? (body.isPreview ? 1 : 0) : null,
      body.id,
      courseId
    );
    return NextResponse.json({ ok: true });
  }

  if (body.entity === "section" && body.id) {
    await db.prepare(
      "UPDATE course_sections SET title = COALESCE(?, title), section_type = COALESCE(?, section_type), description = COALESCE(?, description) WHERE id = ? AND course_id = ?"
    ).run(body.title?.trim() || null, body.sectionType || null, body.description ?? null, body.id, courseId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid content update." }, { status: 400 });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const courseId = Number((await context.params).id);
  if (!await canManageCourse(auth.user.role, auth.user.id, courseId)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity");
  const itemId = Number(searchParams.get("itemId"));
  if (!itemId) return NextResponse.json({ error: "Missing itemId" }, { status: 400 });

  const db = await getDb();
  if (entity === "section") {
    await db.prepare("DELETE FROM course_sections WHERE id = ? AND course_id = ?").run(itemId, courseId);
  } else if (entity === "lesson") {
    await db.prepare("DELETE FROM course_lessons WHERE id = ? AND course_id = ?").run(itemId, courseId);
  } else {
    return NextResponse.json({ error: "Unknown entity." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
