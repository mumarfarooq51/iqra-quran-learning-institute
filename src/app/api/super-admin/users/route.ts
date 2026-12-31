import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, toPlain } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const users = await db
    .prepare(
      `SELECT id, email, username, full_name, role, phone, gender, country, preferred_lang,
              is_active, account_status, rejection_reason, approved_by, approved_at, created_at
       FROM users
       ORDER BY created_at DESC, id DESC`
    )
    .all();

  const history = await db
    .prepare(
      `SELECT h.*, u.full_name as user_name, u.email as user_email, u.role as user_role
       FROM approval_history h
       JOIN users u ON u.id = h.user_id
       ORDER BY h.created_at DESC, h.id DESC LIMIT 150`
    )
    .all();

  const admissionHistory = await db
    .prepare(
      `SELECT ah.*, a.application_no, a.student_name
       FROM admission_history ah
       JOIN admissions a ON a.id = ah.admission_id
       ORDER BY ah.created_at DESC, ah.id DESC LIMIT 150`
    )
    .all();

  return NextResponse.json({
    users: toPlain(users),
    approvalHistory: toPlain(history),
    admissionHistory: toPlain(admissionHistory),
  });
}

const actionSchema = z.object({
  userId: z.coerce.number().int().positive(),
  action: z.enum(["APPROVE", "REJECT", "SUSPEND", "ACTIVATE"]),
  reason: z.string().max(600).optional().nullable(),
});

export async function PATCH(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = actionSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid approval action." }, { status: 400 });
  }

  const { userId, action, reason } = parsed.data;
  if (userId === auth.user.id && (action === "SUSPEND" || action === "REJECT")) {
    return NextResponse.json({ error: "Super Admin cannot suspend or reject their own master account." }, { status: 400 });
  }

  const db = await getDb();
  const target = await db.prepare("SELECT id, email, full_name, role FROM users WHERE id = ?").get(userId) as
    | { id: number; email: string; full_name: string; role: string }
    | undefined;
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });

  if (action === "REJECT" && (!reason || reason.trim().length < 3)) {
    return NextResponse.json({ error: "Please provide a clear rejection reason." }, { status: 400 });
  }

  if (action === "APPROVE") {
    await db.prepare(
      `UPDATE users
       SET account_status = 'ACTIVE', is_active = 1, rejection_reason = NULL,
           approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    ).run(auth.user.id, userId);

    await db.prepare(
      "INSERT INTO notifications (user_id, title, body, type) VALUES (?, ?, ?, 'success')"
    ).run(userId, "Account Approved", "Your IQRA LMS account has been approved by Super Admin. You can now log in.");
  } else if (action === "REJECT") {
    await db.prepare(
      `UPDATE users
       SET account_status = 'REJECTED', is_active = 0, rejection_reason = ?,
           approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    ).run(reason!.trim(), auth.user.id, userId);

    await db.prepare(
      "INSERT INTO notifications (user_id, title, body, type) VALUES (?, ?, ?, 'error')"
    ).run(userId, "Registration Rejected", `Reason: ${reason!.trim()}`);
  } else if (action === "SUSPEND") {
    await db.prepare(
      `UPDATE users
       SET account_status = 'SUSPENDED', is_active = 0, rejection_reason = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(reason?.trim() || "Suspended by Super Admin.", userId);
  } else if (action === "ACTIVATE") {
    await db.prepare(
      `UPDATE users
       SET account_status = 'ACTIVE', is_active = 1, rejection_reason = NULL, updated_at = datetime('now')
       WHERE id = ?`
    ).run(userId);
  }

  const historyAction =
    action === "APPROVE"
      ? "APPROVED"
      : action === "REJECT"
        ? "REJECTED"
        : action === "SUSPEND"
          ? "SUSPENDED"
          : "ACTIVATED";

  await db.prepare(
    "INSERT INTO approval_history (user_id, actor_id, actor_email, action, reason) VALUES (?, ?, ?, ?, ?)"
  ).run(userId, auth.user.id, auth.user.email, historyAction, reason?.trim() || null);

  await logAudit(
    auth.user,
    `USER_${historyAction}`,
    "user",
    userId,
    `${historyAction} account ${target.email} (${target.role}).${reason ? ` Reason: ${reason}` : ""}`
  );

  return NextResponse.json({ ok: true, status: action === "APPROVE" || action === "ACTIVATE" ? "ACTIVE" : historyAction });
}
