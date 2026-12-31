import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { verifyPassword } from "@/lib/password";
import { setSessionCookie, signSessionToken } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { verifyTotp } from "@/lib/totp";
import { logAudit } from "@/lib/audit";
import { ROLE_HOME, type DbUser } from "@/types";

const loginSchema = z.object({
  email: z.string().min(2).max(160), // supports email or username
  password: z.string().min(1),
  totpCode: z.string().max(10).optional(),
});

interface ExtendedDbUser extends DbUser {
  username?: string | null;
  account_status?: string;
  rejection_reason?: string | null;
  two_factor_enabled?: number;
  two_factor_secret?: string | null;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email/username and password." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const identifier = parsed.data.email.trim().toLowerCase();
    const storageMode = process.env.VERCEL ? "vercel_tmp_ephemeral" : "local_sqlite";
    const user = await db
      .prepare(
        "SELECT * FROM users WHERE LOWER(email) = ? OR (username IS NOT NULL AND LOWER(username) = ?)"
      )
      .get(identifier, identifier) as ExtendedDbUser | undefined;

    if (!user) {
      const totalUsers = (await db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
      console.warn("[auth/login] FAILED", {
        reason: "user_not_found",
        identifier,
        storageMode,
        totalUsers,
      });
      return NextResponse.json(
        {
          error:
            process.env.VERCEL && totalUsers <= 12
              ? "Invalid login credentials. (Note: Vercel /tmp SQLite is ephemeral — newly created accounts reset across serverless instances.)"
              : "Invalid login credentials.",
        },
        { status: 401 }
      );
    }

    if (!verifyPassword(parsed.data.password, user.password_hash)) {
      console.warn("[auth/login] FAILED", {
        reason: "password_mismatch",
        identifier,
        role: user.role,
        storageMode,
      });
      return NextResponse.json(
        { error: "Invalid login credentials." },
        { status: 401 }
      );
    }

    const status = String(user.account_status || (user.is_active ? "ACTIVE" : "SUSPENDED")).toUpperCase();
    if (status === "PENDING_APPROVAL") {
      console.warn("[auth/login] BLOCKED", { reason: "not_approved", identifier, role: user.role });
      return NextResponse.json(
        { error: "Your account registration is pending Super Admin approval. You cannot log in until approved." },
        { status: 403 }
      );
    }
    if (status === "REJECTED") {
      console.warn("[auth/login] BLOCKED", { reason: "rejected", identifier, role: user.role });
      return NextResponse.json(
        {
          error: user.rejection_reason
            ? `Your registration was rejected: ${user.rejection_reason}`
            : "Your registration was rejected. Contact the institute administration.",
        },
        { status: 403 }
      );
    }
    if (status === "SUSPENDED" || !user.is_active) {
      console.warn("[auth/login] BLOCKED", { reason: "suspended", identifier, role: user.role });
      return NextResponse.json(
        { error: "Your account has been suspended. Please contact the Super Admin." },
        { status: 403 }
      );
    }

    // Optional Two-Factor Authentication (TOTP)
    if (user.two_factor_enabled && user.two_factor_secret) {
      if (!parsed.data.totpCode) {
        return NextResponse.json(
          { requiresTwoFactor: true, error: "Enter your 6-digit authenticator verification code." },
          { status: 401 }
        );
      }
      const rawSecret = decryptSecret(user.two_factor_secret);
      if (!verifyTotp(rawSecret, parsed.data.totpCode)) {
        return NextResponse.json(
          { requiresTwoFactor: true, error: "Invalid two-factor authentication code." },
          { status: 401 }
        );
      }
    }

    const token = signSessionToken(user.id, user.role);
    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        preferredLang: user.preferred_lang,
        avatarInitials: user.avatar_initials,
      },
      redirectTo: ROLE_HOME[user.role],
    });
    setSessionCookie(response, token);

    await logAudit(
      {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        preferredLang: user.preferred_lang,
        avatarInitials: user.avatar_initials,
      },
      "LOGIN_SUCCESS",
      "user",
      user.id,
      `Authenticated sign-in to ${user.role} portal.`
    );

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}
