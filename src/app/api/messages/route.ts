import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const db = await getDb();

  let messages: unknown[];
  if (auth.user.role === "super_admin" || auth.user.role === "admin") {
    messages = await db
      .prepare(
        `SELECT m.*, u.full_name as sender_name, u.role as sender_role,
                r.full_name as recipient_name, s.full_name as student_name
         FROM messages m
         JOIN users u ON u.id = m.sender_id
         LEFT JOIN users r ON r.id = m.recipient_id
         LEFT JOIN users s ON s.id = m.student_id
         ORDER BY m.created_at DESC LIMIT 80`
      )
      .all();
  } else if (auth.user.role === "teacher") {
    messages = await db
      .prepare(
        `SELECT DISTINCT m.*, u.full_name as sender_name, u.role as sender_role,
                r.full_name as recipient_name, s.full_name as student_name
         FROM messages m
         JOIN users u ON u.id = m.sender_id
         LEFT JOIN users r ON r.id = m.recipient_id
         LEFT JOIN users s ON s.id = m.student_id
         WHERE m.sender_id = ?
            OR m.recipient_id = ?
            OR (
              m.recipient_role = 'teacher'
              AND m.student_id IN (
                SELECT e.student_id FROM enrollments e
                JOIN classes cl ON cl.id = e.class_id
                WHERE cl.teacher_id = ? AND e.status = 'active'
              )
            )
         ORDER BY m.created_at DESC LIMIT 50`
      )
      .all(auth.user.id, auth.user.id, auth.user.id);
  } else {
    // Student / Parent / Accountant / Librarian / Dept Head: strictly own sent or received
    messages = await db
      .prepare(
        `SELECT m.*, u.full_name as sender_name, u.role as sender_role,
                r.full_name as recipient_name, s.full_name as student_name
         FROM messages m
         JOIN users u ON u.id = m.sender_id
         LEFT JOIN users r ON r.id = m.recipient_id
         LEFT JOIN users s ON s.id = m.student_id
         WHERE m.sender_id = ? OR m.recipient_id = ?
         ORDER BY m.created_at DESC LIMIT 50`
      )
      .all(auth.user.id, auth.user.id);
  }

  return NextResponse.json({ messages: toPlain(messages) });
}

const msgSchema = z.object({
  recipientId: z.coerce.number().int().positive().optional().nullable(),
  recipientRole: z.string().optional().nullable(),
  studentId: z.coerce.number().int().positive().optional().nullable(),
  subject: z.string().min(2).max(150),
  body: z.string().min(5).max(2000),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;

  const parsed = msgSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please complete subject and message." }, { status: 400 });
  }

  const db = await getDb();

  // Verify parent can only attach their own linked child's studentId
  if (auth.user.role === "parent" && parsed.data.studentId) {
    const linked = await db
      .prepare("SELECT id FROM parent_student WHERE parent_id = ? AND student_id = ?")
      .get(auth.user.id, parsed.data.studentId);
    if (!linked) {
      return NextResponse.json({ error: "Forbidden: student is not linked to your parent account." }, { status: 403 });
    }
  }

  const res = await db
    .prepare(
      `INSERT INTO messages (sender_id, recipient_role, recipient_id, student_id, subject, body)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      auth.user.id,
      parsed.data.recipientRole || null,
      parsed.data.recipientId || null,
      parsed.data.studentId || null,
      parsed.data.subject.trim(),
      parsed.data.body.trim()
    );

  return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
}
