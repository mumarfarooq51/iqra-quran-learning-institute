import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/password";
import { getInitials } from "@/lib/utils";
import { dispatchWhatsAppNotification } from "@/lib/whatsapp";

const decisionSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(["APPROVED", "REJECTED", "INFO_REQUESTED", "CREATE_ACCOUNT"]),
  notes: z.string().max(1000).optional().nullable(),
  studentEmail: z.string().email().optional(),
  studentUsername: z.string().min(3).max(40).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = decisionSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid admission decision payload." }, { status: 400 });
  }

  const db = await getDb();
  const app = await db.prepare("SELECT * FROM admissions WHERE id = ?").get(parsed.data.id) as
    | Record<string, unknown>
    | undefined;

  if (!app) return NextResponse.json({ error: "Application not found." }, { status: 404 });

  // Separate action: Create/Link Student Account AFTER admission approval
  if (parsed.data.status === "CREATE_ACCOUNT") {
    if (!["admin", "super_admin"].includes(auth.user.role)) {
      return NextResponse.json(
        { error: "Only Admin or Super Admin can create student user accounts." },
        { status: 403 }
      );
    }
    if (app.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Admission must be APPROVED before creating or linking a student account." },
        { status: 400 }
      );
    }
    const targetEmail = (parsed.data.studentEmail || String(app.email || "")).trim().toLowerCase();
    if (!targetEmail) {
      return NextResponse.json(
        { error: "Please provide a unique student email address to create the account." },
        { status: 400 }
      );
    }
    const existing = await db.prepare("SELECT id, email FROM users WHERE LOWER(email) = ?").get(targetEmail) as
      | { id: number; email: string }
      | undefined;

    let studentId: number;
    let generatedPasswordNote: string | null = null;
    let temporaryPassword: string | null = null;

    if (existing) {
      studentId = existing.id;
    } else {
      // Unique random initial password (never shared across users!)
      const randomPass = crypto.randomBytes(9).toString("base64url");
      temporaryPassword = randomPass;
      const username =
        parsed.data.studentUsername?.trim().toLowerCase() ||
        `std.${String(app.application_no).toLowerCase().replace(/[^a-z0-9]/g, "")}`;

      const res = await db
        .prepare(
          `INSERT INTO users (
            email, username, password_hash, full_name, role, phone, gender, country, preferred_lang,
            is_active, account_status, approved_by, approved_at, avatar_initials
          ) VALUES (?, ?, ?, ?, 'student', ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?)`
        )
        .run(
          targetEmail,
          username,
          hashPassword(randomPass),
          String(app.student_name),
          String(app.phone || ""),
          String(app.gender || "Male"),
          app.country ? String(app.country) : null,
          ["en", "ur", "ar"].includes(String(app.preferred_lang)) ? String(app.preferred_lang) : "en",
          // Super Admin can activate directly; regular Admin places into PENDING_APPROVAL policy
          auth.user.role === "super_admin" ? 1 : 0,
          auth.user.role === "super_admin" ? "ACTIVE" : "PENDING_APPROVAL",
          auth.user.id,
          getInitials(String(app.student_name))
        );
      studentId = Number(res.lastInsertRowid);
      generatedPasswordNote =
        auth.user.role === "super_admin"
          ? "Account created as ACTIVE with a unique random password (advise student to reset password upon login)."
          : "Account created as PENDING_APPROVAL awaiting Super Admin activation.";

      await db.prepare(
        "INSERT INTO approval_history (user_id, actor_id, actor_email, action, reason) VALUES (?, ?, ?, ?, ?)"
      ).run(
        studentId,
        auth.user.id,
        auth.user.email,
        auth.user.role === "super_admin" ? "APPROVED" : "REGISTERED",
        `Created from approved admission ${app.application_no}.`
      );
    }

    await db.prepare("UPDATE admissions SET linked_user_id = ? WHERE id = ?").run(studentId, Number(app.id));

    if (app.course_id) {
      const cls = await db
        .prepare("SELECT id FROM classes WHERE course_id = ? AND status = 'active' LIMIT 1")
        .get(Number(app.course_id)) as { id: number } | undefined;
      if (cls) {
        await db.prepare(
          "INSERT OR IGNORE INTO enrollments (student_id, class_id, course_id, enrolled_at, status) VALUES (?, ?, ?, date('now'), 'active')"
        ).run(studentId, cls.id, Number(app.course_id));
      }
    }

    await logAudit(
      auth.user,
      "ADMISSION_ACCOUNT_LINKED",
      "admission",
      String(app.application_no),
      `Linked student account #${studentId} (${targetEmail}) to admission ${app.application_no}.`
    );

    return NextResponse.json({
      ok: true,
      studentId,
      email: targetEmail,
      temporaryPassword, // Shown once to authenticated admin only; never logged or stored in plain text
      accountStatus: auth.user.role === "super_admin" ? "ACTIVE" : "PENDING_APPROVAL",
      note: generatedPasswordNote,
    });
  }

  // Admission decision ONLY (separate from user account approval!)
  await db.prepare(
    `UPDATE admissions
     SET status = ?, decision_notes = ?, reviewed_by = ?, reviewed_at = datetime('now')
     WHERE id = ?`
  ).run(parsed.data.status, parsed.data.notes?.trim() || null, auth.user.id, Number(app.id));

  await db.prepare(
    "INSERT INTO admission_history (admission_id, actor_id, actor_email, status, notes) VALUES (?, ?, ?, ?, ?)"
  ).run(Number(app.id), auth.user.id, auth.user.email, parsed.data.status, parsed.data.notes?.trim() || null);

  // Attempt applicant decision notification via WhatsApp if configured
  const applicantPhone = String(app.whatsapp_number || app.phone || "");
  if (applicantPhone) {
    const decisionMsg =
      `Assalam-o-Alaikum ${app.student_name},\n\n` +
      `Update on your admission application (${app.application_no}) at IQRA QURAN LEARNING INSTITUTE:\n` +
      `Status: ${parsed.data.status.replace("_", " ")}\n` +
      (parsed.data.notes ? `Notes: ${parsed.data.notes}\n` : "") +
      `\nJazakAllah Khair.\nIQRA QURAN LEARNING INSTITUTE`;

    await dispatchWhatsAppNotification({
      dedupeKey: `admission:${app.application_no}:decision:${parsed.data.status}`,
      admissionId: Number(app.id),
      recipient: applicantPhone,
      notificationType: "decision",
      bodyText: decisionMsg,
    });
  }

  await logAudit(
    auth.user,
    `ADMISSION_${parsed.data.status}`,
    "admission",
    String(app.application_no),
    `Admission ${app.application_no} set to ${parsed.data.status}.`
  );

  return NextResponse.json({ ok: true, status: parsed.data.status });
}

export async function DELETE(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) {
    return NextResponse.json({ error: "Missing admission application ID." }, { status: 400 });
  }

  const db = await getDb();
  const app = await db
    .prepare("SELECT id, application_no, student_name FROM admissions WHERE id = ?")
    .get(id) as { id: number; application_no: string; student_name: string } | undefined;

  if (!app) {
    return NextResponse.json({ error: "Admission application not found." }, { status: 404 });
  }

  await db.prepare("DELETE FROM admission_history WHERE admission_id = ?").run(id);
  await db.prepare("UPDATE whatsapp_logs SET admission_id = NULL WHERE admission_id = ?").run(id);
  await db.prepare("DELETE FROM admissions WHERE id = ?").run(id);

  await logAudit(
    auth.user,
    "ADMISSION_DELETED",
    "admission",
    String(app.application_no),
    `Deleted admission application ${app.application_no} (${app.student_name}).`
  );

  return NextResponse.json({ ok: true });
}
