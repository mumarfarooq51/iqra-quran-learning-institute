import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const invoiceSchema = z.object({
  studentId: z.coerce.number().int().positive(),
  courseId: z.coerce.number().int().positive().optional().nullable(),
  billingMonth: z.string().regex(/^\d{4}-\d{2}$/),
  amount: z.coerce.number().positive().max(100000),
  discount: z.coerce.number().min(0).max(100000).default(0),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(400).optional().nullable(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["accountant", "super_admin", "admin"]);
  if ("error" in auth) return auth.error;

  const parsed = invoiceSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check all invoice fields." }, { status: 400 });
  }

  const totalAmount = Math.max(0, parsed.data.amount - parsed.data.discount);
  const db = await getDb();
  const count = (await db.prepare("SELECT COUNT(*) as c FROM invoices").get() as { c: number }).c;
  const invNo = `INV-${new Date().getFullYear()}-${String(1001 + count)}`;

  const res = await db
    .prepare(
      `INSERT INTO invoices (invoice_number, student_id, course_id, billing_month, amount, discount, total_amount, paid_amount, due_date, status, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'pending', ?, ?)`
    )
    .run(
      invNo,
      parsed.data.studentId,
      parsed.data.courseId || null,
      parsed.data.billingMonth,
      parsed.data.amount,
      parsed.data.discount,
      totalAmount,
      parsed.data.dueDate,
      parsed.data.notes?.trim() || null,
      auth.user.id
    );

  await logAudit(auth.user, "INVOICE_CREATED", "invoice", invNo, `Issued invoice ${invNo} ($${totalAmount}) for student #${parsed.data.studentId}.`);
  return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid), invoiceNumber: invNo }, { status: 201 });
}
