import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const createSchema = z.object({
  classId: z.coerce.number().int().positive(),
  title: z.string().min(3).max(160),
  description: z.string().min(5).max(1500),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maxMarks: z.coerce.number().int().min(1).max(500).default(100),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["teacher", "admin", "super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid assignment data." }, { status: 400 });
  }

  const db = await getDb();
  if (auth.user.role === "teacher") {
    const ownsClass = await db
      .prepare("SELECT id FROM classes WHERE id = ? AND teacher_id = ?")
      .get(parsed.data.classId, auth.user.id);
    if (!ownsClass) {
      return NextResponse.json({ error: "Forbidden: you are not assigned to this class." }, { status: 403 });
    }
  }

  const res = await db
    .prepare(
      `INSERT INTO assignments (class_id, teacher_id, title, description, due_date, max_marks)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.classId,
      auth.user.id,
      parsed.data.title.trim(),
      parsed.data.description.trim(),
      parsed.data.dueDate,
      parsed.data.maxMarks
    );

  await logAudit(auth.user, "ASSIGNMENT_CREATED", "assignment", Number(res.lastInsertRowid), `Created assignment "${parsed.data.title}".`);
  return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
}

const gradeSchema = z.object({
  submissionId: z.coerce.number().int().positive(),
  marks: z.coerce.number().min(0).max(500),
  feedback: z.string().max(1000).optional().nullable(),
  status: z.enum(["graded", "resubmit"]).default("graded"),
});

export async function PATCH(req: Request) {
  const auth = await requireApiAuth(["teacher", "admin", "super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = gradeSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid grading data." }, { status: 400 });
  }

  const db = await getDb();
  if (auth.user.role === "teacher") {
    const ownsSubmission = await db
      .prepare(
        `SELECT s.id FROM submissions s
         JOIN assignments a ON a.id = s.assignment_id
         JOIN classes cl ON cl.id = a.class_id
         WHERE s.id = ? AND cl.teacher_id = ?`
      )
      .get(parsed.data.submissionId, auth.user.id);
    if (!ownsSubmission) {
      return NextResponse.json({ error: "Forbidden: this submission is not in your assigned classes." }, { status: 403 });
    }
  }

  await db.prepare(
    `UPDATE submissions
     SET marks = ?, feedback = ?, status = ?, graded_by = ?, graded_at = datetime('now')
     WHERE id = ?`
  ).run(
    parsed.data.marks,
    parsed.data.feedback?.trim() || null,
    parsed.data.status,
    auth.user.id,
    parsed.data.submissionId
  );

  await logAudit(auth.user, "SUBMISSION_GRADED", "submission", parsed.data.submissionId, `Graded submission with ${parsed.data.marks} marks.`);
  return NextResponse.json({ ok: true });
}
