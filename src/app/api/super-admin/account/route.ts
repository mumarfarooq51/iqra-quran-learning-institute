import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireApiAuth, setSessionCookie, signSessionToken } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { logAudit } from "@/lib/audit";
import { getInitials } from "@/lib/utils";
import type { Language, UserRole } from "@/types";

export const dynamic = "force-dynamic";

interface AccountRow {
  id: number;
  email: string;
  username: string | null;
  password_hash: string;
  full_name: string;
  role: UserRole;
  preferred_lang: Language;
  avatar_initials: string;
}

export async function GET() {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT id, email, username, full_name, role, preferred_lang, avatar_initials FROM users WHERE id = ? AND role = 'super_admin'"
    )
    .get<Omit<AccountRow, "password_hash">>(auth.user.id);

  if (!row) {
    return NextResponse.json({ error: "Super Admin account not found." }, { status: 404 });
  }

  return NextResponse.json({
    account: {
      id: row.id,
      email: row.email,
      username: row.username || "",
      fullName: row.full_name,
      avatarInitials: row.avatar_initials || getInitials(row.full_name),
    },
  });
}

const updateAccountSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120).optional(),
  email: z.string().trim().toLowerCase().email("Please enter a valid login email.").max(160).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .regex(/^[a-z0-9._-]*$/, "Username can only contain letters, numbers, dots, underscores, and hyphens.")
    .optional(),
  newPassword: z.string().max(128).optional(),
  confirmPassword: z.string().max(128).optional(),
  currentPassword: z.string().min(1, "Current password is required to save changes."),
});

export async function PUT(req: Request) {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Invalid account details.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT id, email, username, password_hash, full_name, role, preferred_lang, avatar_initials FROM users WHERE id = ? AND role = 'super_admin'"
    )
    .get<AccountRow>(auth.user.id);

  if (!row) {
    return NextResponse.json({ error: "Super Admin account not found." }, { status: 404 });
  }

  if (!verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 });
  }

  const nextFullName = parsed.data.fullName !== undefined ? parsed.data.fullName : row.full_name;
  const nextEmail = parsed.data.email !== undefined ? parsed.data.email : row.email.toLowerCase();
  const rawUsername = parsed.data.username !== undefined ? parsed.data.username : row.username || "";
  const nextUsername = rawUsername ? rawUsername : null;
  const newPassword = parsed.data.newPassword || "";
  const confirmPassword = parsed.data.confirmPassword || "";

  if (nextUsername && nextUsername.length < 3) {
    return NextResponse.json({ error: "Username must be at least 3 characters." }, { status: 400 });
  }

  if (newPassword) {
    if (newPassword.length < 8) {
      return NextResponse.json({ error: "New password must be at least 8 characters." }, { status: 400 });
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: "New password and confirmation do not match." }, { status: 400 });
    }
  }

  if (nextEmail !== row.email.toLowerCase()) {
    const emailConflict = await db
      .prepare("SELECT id FROM users WHERE LOWER(email) = ? AND id != ?")
      .get<{ id: number }>(nextEmail, row.id);
    if (emailConflict) {
      return NextResponse.json({ error: "That email is already in use by another account." }, { status: 409 });
    }
  }

  if (nextUsername && nextUsername !== (row.username || "").toLowerCase()) {
    const usernameConflict = await db
      .prepare("SELECT id FROM users WHERE username IS NOT NULL AND LOWER(username) = ? AND id != ?")
      .get<{ id: number }>(nextUsername, row.id);
    if (usernameConflict) {
      return NextResponse.json({ error: "That username is already in use by another account." }, { status: 409 });
    }
  }

  const changedFields: string[] = [];
  if (nextFullName !== row.full_name) changedFields.push("full_name");
  if (nextEmail !== row.email.toLowerCase()) changedFields.push("email");
  if ((nextUsername || "") !== (row.username || "").toLowerCase()) changedFields.push("username");
  if (newPassword) changedFields.push("password");

  if (changedFields.length === 0) {
    return NextResponse.json({ error: "No changes detected." }, { status: 400 });
  }

  const nextInitials = getInitials(nextFullName);
  const nextPasswordHash = newPassword ? hashPassword(newPassword) : row.password_hash;

  await db
    .prepare(
      `UPDATE users
       SET full_name = ?, avatar_initials = ?, email = ?, username = ?, password_hash = ?, updated_at = datetime('now')
       WHERE id = ? AND role = 'super_admin'`
    )
    .run(nextFullName, nextInitials, nextEmail, nextUsername, nextPasswordHash, row.id);

  const updatedUser = {
    id: row.id,
    email: nextEmail,
    fullName: nextFullName,
    role: row.role,
    preferredLang: row.preferred_lang || "en",
    avatarInitials: nextInitials,
  };

  await logAudit(
    updatedUser,
    "SUPER_ADMIN_ACCOUNT_UPDATED",
    "user",
    row.id,
    `Updated Super Admin account fields: ${changedFields.join(", ")}.`
  );

  const token = signSessionToken(updatedUser.id, updatedUser.role, {
    email: updatedUser.email,
    fullName: updatedUser.fullName,
    preferredLang: updatedUser.preferredLang,
    avatarInitials: updatedUser.avatarInitials,
  });

  const response = NextResponse.json({
    ok: true,
    passwordChanged: Boolean(newPassword),
    user: {
      ...updatedUser,
      username: nextUsername || "",
    },
  });
  setSessionCookie(response, token);
  return response;
}
