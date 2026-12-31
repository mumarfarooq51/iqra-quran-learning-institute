import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const submitSchema = z.object({
  assignmentId: z.coerce.number().int().positive(),
  content: z.string().min(5).max(3000),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["student"]);
  if ("error" in auth) return auth.error;

  const parsed = submitSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please write your submission (min 5 characters)." }, { status: 400 });
  }

  const db = await getDb();
  // Ensure student is enrolled in the assignment's class
  const allowed = await db
    .prepare(
      `SELECT a.id, a.title FROM assignments a
       JOIN enrollments e ON e.class_id = a.class_id
       WHERE a.id = ? AND e.student_id = ?`
    )
    .get(parsed.data.assignmentId, auth.user.id) as { id: number; title: string } | undefined;

  if (!allowed) {
    return NextResponse.json({ error: "Assignment not found for your classes." }, { status: 403 });
  }

  await db.prepare(
    `INSERT INTO submissions (assignment_id, student_id, content, submitted_at, status)
     VALUES (?, ?, ?, datetime('now'), 'submitted')
     ON CONFLICT(assignment_id, student_id)
     DO UPDATE SET content = excluded.content, submitted_at = datetime('now'), status = 'submitted'`
  ).run(parsed.data.assignmentId, auth.user.id, parsed.data.content.trim());

  await logAudit(auth.user, "ASSIGNMENT_SUBMITTED", "assignment", allowed.id, `Submitted work for "${allowed.title}".`);
  return NextResponse.json({ ok: true });
}
