import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const paymentSchema = z.object({
  invoiceId: z.coerce.number().int().positive(),
  amount: z.coerce.number().positive().max(100000),
  paymentMethod: z.enum(["bank_transfer", "card", "cash", "online", "jazzcash", "easypaisa"]),
  referenceNo: z.string().max(80).optional().nullable(),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(400).optional().nullable(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["accountant", "super_admin", "admin"]);
  if ("error" in auth) return auth.error;

  const parsed = paymentSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check all payment details." }, { status: 400 });
  }

  const db = await getDb();
  const inv = await db
    .prepare("SELECT id, invoice_number, student_id, total_amount, paid_amount FROM invoices WHERE id = ?")
    .get(parsed.data.invoiceId) as
    | { id: number; invoice_number: string; student_id: number; total_amount: number; paid_amount: number }
    | undefined;

  if (!inv) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  const remaining = Math.max(0, inv.total_amount - inv.paid_amount);
  if (parsed.data.amount > remaining + 0.01) {
    return NextResponse.json(
      { error: `Payment exceeds remaining balance (${remaining.toFixed(2)}).` },
      { status: 400 }
    );
  }

  const count = (await db.prepare("SELECT COUNT(*) as c FROM payments").get() as { c: number }).c;
  const receiptNo = `RCP-${new Date().getFullYear()}-${String(5001 + count)}`;

  const res = await db
    .prepare(
      `INSERT INTO payments (receipt_number, invoice_id, student_id, amount, payment_method, reference_no, payment_date, recorded_by, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      receiptNo,
      inv.id,
      inv.student_id,
      parsed.data.amount,
      parsed.data.paymentMethod,
      parsed.data.referenceNo?.trim() || null,
      parsed.data.paymentDate,
      auth.user.id,
      parsed.data.notes?.trim() || null
    );

  const newPaid = inv.paid_amount + parsed.data.amount;
  const newStatus = newPaid >= inv.total_amount - 0.01 ? "paid" : "partial";
  await db.prepare("UPDATE invoices SET paid_amount = ?, status = ? WHERE id = ?").run(
    newPaid,
    newStatus,
    inv.id
  );

  await logAudit(
    auth.user,
    "PAYMENT_RECORDED",
    "payment",
    receiptNo,
    `Recorded ${parsed.data.amount} payment (${parsed.data.paymentMethod}) against ${inv.invoice_number}. Status → ${newStatus}.`
  );

  return NextResponse.json(
    { ok: true, id: Number(res.lastInsertRowid), receiptNumber: receiptNo, status: newStatus },
    { status: 201 }
  );
}
