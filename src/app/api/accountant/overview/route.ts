import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";

export async function GET() {
  const auth = await requireApiAuth(["accountant", "super_admin", "admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const settings = await getInstitutionSettings();

  const invoices = await db
    .prepare(
      `SELECT i.*, u.full_name as student_name, u.email as student_email, c.title_en as course_title
       FROM invoices i
       JOIN users u ON u.id = i.student_id
       LEFT JOIN courses c ON c.id = i.course_id
       ORDER BY i.created_at DESC, i.id DESC`
    )
    .all() as Array<{
      id: number;
      total_amount: number;
      paid_amount: number;
      status: string;
      billing_month: string;
      course_title: string | null;
    }>;

  const payments = await db
    .prepare(
      `SELECT p.*, i.invoice_number, i.billing_month, u.full_name as student_name, r.full_name as recorded_by_name
       FROM payments p
       JOIN invoices i ON i.id = p.invoice_id
       JOIN users u ON u.id = p.student_id
       LEFT JOIN users r ON r.id = p.recorded_by
       ORDER BY p.payment_date DESC, p.id DESC`
    )
    .all() as Array<{ amount: number; payment_date: string }>;

  const expenses = await db
    .prepare(
      `SELECT e.*, u.full_name as recorded_by_name
       FROM expenses e
       LEFT JOIN users u ON u.id = e.recorded_by
       ORDER BY e.expense_date DESC, e.id DESC`
    )
    .all() as Array<{ amount: number; category: string }>;

  const students = await db
    .prepare("SELECT id, full_name, email FROM users WHERE role = 'student' AND is_active = 1 ORDER BY full_name ASC")
    .all();

  const courses = await db
    .prepare("SELECT id, code, title_en, monthly_fee FROM courses WHERE is_active = 1 ORDER BY id ASC")
    .all();

  const activeInvoices = invoices.filter((i) => i.status !== "cancelled");
  const totalBilled = activeInvoices.reduce((s, i) => s + i.total_amount, 0);
  const totalCollected = activeInvoices.reduce((s, i) => s + i.paid_amount, 0);
  const totalPending = Math.max(0, totalBilled - totalCollected);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const overdueCount = activeInvoices.filter((i) => i.status === "overdue").length;
  const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 100;

  // Revenue by course chart
  const byCourseMap = new Map<string, { billed: number; collected: number }>();
  for (const inv of activeInvoices) {
    const label = (inv.course_title || "General").split(" ").slice(0, 2).join(" ");
    const cur = byCourseMap.get(label) || { billed: 0, collected: 0 };
    cur.billed += inv.total_amount;
    cur.collected += inv.paid_amount;
    byCourseMap.set(label, cur);
  }
  const revenueByCourse = Array.from(byCourseMap.entries()).map(([course, vals]) => ({
    course,
    billed: Math.round(vals.billed),
    collected: Math.round(vals.collected),
  }));

  // Monthly billed vs collected
  const byMonthMap = new Map<string, { billed: number; collected: number }>();
  for (const inv of activeInvoices) {
    const cur = byMonthMap.get(inv.billing_month) || { billed: 0, collected: 0 };
    cur.billed += inv.total_amount;
    cur.collected += inv.paid_amount;
    byMonthMap.set(inv.billing_month, cur);
  }
  const monthlyTrend = Array.from(byMonthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, vals]) => ({
      month,
      billed: Math.round(vals.billed),
      collected: Math.round(vals.collected),
    }));

  return NextResponse.json({
    settings,
    kpis: {
      totalBilled,
      totalCollected,
      totalPending,
      totalExpenses,
      netBalance: totalCollected - totalExpenses,
      overdueCount,
      collectionRate,
    },
    revenueByCourse,
    monthlyTrend,
    invoices,
    payments,
    expenses,
    students,
    courses,
  });
}
