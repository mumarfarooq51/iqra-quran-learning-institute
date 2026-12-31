import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const db = getDb();

  const messages = db
    .prepare(
      `SELECT m.*, u.full_name as sender_name, u.role as sender_role,
              r.full_name as recipient_name, s.full_name as student_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       LEFT JOIN users r ON r.id = m.recipient_id
       LEFT JOIN users s ON s.id = m.student_id
       WHERE m.sender_id = ? OR m.recipient_id = ? OR m.recipient_role = ?
       ORDER BY m.created_at DESC LIMIT 50`
    )
    .all(auth.user.id, auth.user.id, auth.user.role);

  return NextResponse.json({ messages });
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

  const db = getDb();
  const res = db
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
