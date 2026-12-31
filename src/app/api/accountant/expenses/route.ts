import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const expenseSchema = z.object({
  category: z.enum(["salary", "hosting", "software", "marketing", "utilities", "other"]),
  title: z.string().min(3).max(160),
  amount: z.coerce.number().positive().max(1000000),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paidTo: z.string().max(120).optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["accountant", "super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = expenseSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check all expense details." }, { status: 400 });
  }

  const db = await getDb();
  const res = await db
    .prepare(
      `INSERT INTO expenses (category, title, amount, expense_date, paid_to, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.category,
      parsed.data.title.trim(),
      parsed.data.amount,
      parsed.data.expenseDate,
      parsed.data.paidTo?.trim() || null,
      parsed.data.notes?.trim() || null,
      auth.user.id
    );

  await logAudit(auth.user, "EXPENSE_RECORDED", "expense", Number(res.lastInsertRowid), `Recorded expense "${parsed.data.title}" ($${parsed.data.amount}).`);
  return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireApiAuth(["accountant", "super_admin"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Missing expense id." }, { status: 400 });

  await (await getDb()).prepare("DELETE FROM expenses WHERE id = ?").run(id);
  await logAudit(auth.user, "EXPENSE_DELETED", "expense", id, "Removed expense record.");
  return NextResponse.json({ ok: true });
}
