import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { hashPassword } from "@/lib/password";
import { getInitials } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  username: z.string().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/, "Username may only contain letters, numbers, dots, underscores, or hyphens."),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  confirmPassword: z.string().optional(),
  role: z.string(),
  phone: z.string().min(6).max(40),
  gender: z.enum(["Male", "Female"]).optional().default("Male"),
  country: z.string().max(80).optional().nullable(),
  preferredLang: z.enum(["en", "ur", "ar"]).optional().default("en"),
});

// Strict server-side allowlist: public registration can NEVER assign super_admin or admin
const ALLOWED_ROLES = new Set([
  "student",
  "teacher",
  "parent",
  "accountant",
  "librarian",
  "department_head",
]);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please complete all required registration fields." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (!ALLOWED_ROLES.has(d.role)) {
      return NextResponse.json(
        { error: "Public registration cannot create privileged Admin or Super Admin accounts." },
        { status: 403 }
      );
    }

    if (d.confirmPassword !== undefined && d.confirmPassword !== d.password) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const db = await getDb();
    const emailNorm = d.email.trim().toLowerCase();
    const userNorm = d.username.trim().toLowerCase();

    const existsEmail = await db.prepare("SELECT id FROM users WHERE LOWER(email) = ?").get(emailNorm);
    if (existsEmail) {
      return NextResponse.json({ error: "An account with this email address already exists." }, { status: 409 });
    }
    const existsUser = await db.prepare("SELECT id FROM users WHERE username IS NOT NULL AND LOWER(username) = ?").get(userNorm);
    if (existsUser) {
      return NextResponse.json({ error: "This username is already taken. Please choose another." }, { status: 409 });
    }

    // Saved strictly as PENDING_APPROVAL and is_active = 0 (cannot log in until Super Admin approves!)
    const res = await db
      .prepare(
        `INSERT INTO users (
          email, username, password_hash, full_name, role, phone, gender, country, preferred_lang,
          is_active, account_status, avatar_initials
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING_APPROVAL', ?)`
      )
      .run(
        emailNorm,
        userNorm,
        hashPassword(d.password),
        d.fullName.trim(),
        d.role,
        d.phone.trim(),
        d.gender,
        d.country?.trim() || null,
        d.preferredLang,
        getInitials(d.fullName)
      );

    const newUserId = Number(res.lastInsertRowid);

    await db.prepare(
      "INSERT INTO approval_history (user_id, actor_id, actor_email, action, reason) VALUES (?, NULL, ?, 'REGISTERED', ?)"
    ).run(newUserId, emailNorm, `Self-registered as ${d.role}; awaiting Super Admin approval.`);

    await db.prepare(
      "INSERT INTO notifications (user_id, title, body, type) VALUES (?, ?, ?, 'info')"
    ).run(
      newUserId,
      "Registration Received — Pending Approval",
      "Your account request has been submitted and is pending Super Admin review."
    );

    await logAudit(
      null,
      "USER_REGISTERED_PENDING",
      "user",
      newUserId,
      `New ${d.role} registration (${emailNorm}) placed in PENDING_APPROVAL queue.`
    );

    return NextResponse.json(
      {
        ok: true,
        status: "PENDING_APPROVAL",
        message: "Registration submitted! Your account is pending Super Admin approval before you can sign in.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json({ error: "Unable to process registration right now." }, { status: 500 });
  }
}
