import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { getInitials } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

const createUserSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(["super_admin", "admin", "department_head", "teacher", "student", "librarian", "parent", "accountant"]),
  phone: z.string().max(40).optional().nullable(),
  country: z.string().max(80).optional().nullable(),
  gender: z.enum(["Male", "Female"]).optional().default("Male"),
  specialization: z.string().max(160).optional().nullable(),
  preferredLang: z.enum(["en", "ur", "ar"]).optional().default("en"),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["admin", "super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = createUserSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check all required user fields." }, { status: 400 });
  }

  // Only super_admin can create admin / super_admin / department_head / accountant accounts
  if (
    ["super_admin", "admin", "department_head", "accountant"].includes(parsed.data.role) &&
    auth.user.role !== "super_admin"
  ) {
    return NextResponse.json(
      { error: "Only Super Admin can create Admin, Super Admin, Department Head, or Accountant accounts." },
      { status: 403 }
    );
  }

  const db = await getDb();
  const exists = await db
    .prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)")
    .get(parsed.data.email);
  if (exists) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const res = await db
    .prepare(
      `INSERT INTO users (
        email, password_hash, full_name, role, phone, gender, country, preferred_lang,
        is_active, account_status, approved_by, approved_at, avatar_initials, specialization
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'ACTIVE', ?, datetime('now'), ?, ?)`
    )
    .run(
      parsed.data.email.trim().toLowerCase(),
      hashPassword(parsed.data.password),
      parsed.data.fullName.trim(),
      parsed.data.role.toLowerCase(),
      parsed.data.phone?.trim() || null,
      parsed.data.gender,
      parsed.data.country?.trim() || null,
      parsed.data.preferredLang,
      auth.user.id,
      getInitials(parsed.data.fullName),
      parsed.data.specialization?.trim() || null
    );

  const newUserId = Number(res.lastInsertRowid);
  await db.prepare(
    "INSERT INTO approval_history (user_id, actor_id, actor_email, action, reason) VALUES (?, ?, ?, 'APPROVED', 'Created directly by administrator.')"
  ).run(newUserId, auth.user.id, auth.user.email);

  await logAudit(
    auth.user,
    "USER_CREATED",
    "user",
    newUserId,
    `Created ${parsed.data.role} account for ${parsed.data.fullName} (${parsed.data.email}).`
  );

  return NextResponse.json({ ok: true, id: newUserId }, { status: 201 });
}

const patchUserSchema = z.object({
  action: z.enum(["toggle_active", "link_parent", "enroll_student"]),
  userId: z.coerce.number().int().positive().optional(),
  isActive: z.boolean().optional(),
  parentId: z.coerce.number().int().positive().optional(),
  studentId: z.coerce.number().int().positive().optional(),
  classId: z.coerce.number().int().positive().optional(),
  relationship: z.string().max(40).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireApiAuth(["admin", "super_admin"]);
  if ("error" in auth) return auth.error;

  const parsed = patchUserSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const db = await getDb();

  if (parsed.data.action === "toggle_active" && parsed.data.userId) {
    if (parsed.data.userId === auth.user.id) {
      return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 400 });
    }
    const target = await db
      .prepare("SELECT role, email, account_status FROM users WHERE id = ?")
      .get(parsed.data.userId) as { role: string; email: string; account_status?: string } | undefined;
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (target.role === "super_admin" && auth.user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    // Only Super Admin may approve PENDING_APPROVAL or REJECTED accounts
    if (
      parsed.data.isActive &&
      (target.account_status === "PENDING_APPROVAL" || target.account_status === "REJECTED") &&
      auth.user.role !== "super_admin"
    ) {
      return NextResponse.json(
        { error: "Only Super Admin can approve pending or rejected registrations." },
        { status: 403 }
      );
    }
    const nextStatus = parsed.data.isActive ? "ACTIVE" : "SUSPENDED";
    await db.prepare("UPDATE users SET is_active = ?, account_status = ?, updated_at = datetime('now') WHERE id = ?").run(
      parsed.data.isActive ? 1 : 0,
      nextStatus,
      parsed.data.userId
    );
    await logAudit(
      auth.user,
      parsed.data.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      "user",
      parsed.data.userId,
      `Set active=${parsed.data.isActive} for ${target.email}.`
    );
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.action === "link_parent" && parsed.data.parentId && parsed.data.studentId) {
    await db.prepare(
      "INSERT OR IGNORE INTO parent_student (parent_id, student_id, relationship) VALUES (?, ?, ?)"
    ).run(parsed.data.parentId, parsed.data.studentId, parsed.data.relationship || "Parent");
    await logAudit(
      auth.user,
      "PARENT_LINKED",
      "parent_student",
      `${parsed.data.parentId}-${parsed.data.studentId}`,
      `Linked parent #${parsed.data.parentId} to student #${parsed.data.studentId}.`
    );
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.action === "enroll_student" && parsed.data.studentId && parsed.data.classId) {
    const cls = await db
      .prepare("SELECT id, course_id FROM classes WHERE id = ?")
      .get(parsed.data.classId) as { id: number; course_id: number } | undefined;
    if (!cls) return NextResponse.json({ error: "Class not found." }, { status: 404 });

    await db.prepare(
      "INSERT OR IGNORE INTO enrollments (student_id, class_id, course_id, enrolled_at, status) VALUES (?, ?, ?, date('now'), 'active')"
    ).run(parsed.data.studentId, cls.id, cls.course_id);
    await logAudit(
      auth.user,
      "STUDENT_ENROLLED",
      "enrollment",
      `${parsed.data.studentId}-${cls.id}`,
      `Enrolled student #${parsed.data.studentId} in class #${cls.id}.`
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
