import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import type { Language, SessionUser, UserRole } from "@/types";

export const SESSION_COOKIE = "iqra_session";
export const LANG_COOKIE = "iqra_lang";

const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  const configured =
    process.env.AUTH_SECRET ||
    process.env.JWT_SECRET ||
    process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) {
    return configured;
  }
  return "iqra-dev-session-secret-change-in-production-2026";
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64").toString("utf8");
}

interface TokenPayload {
  uid: number;
  email?: string;
  fullName?: string;
  role: UserRole;
  preferredLang?: Language;
  avatarInitials?: string;
  exp: number;
}

export function signSessionToken(
  userId: number,
  role: UserRole,
  claims?: { email?: string; fullName?: string; preferredLang?: Language; avatarInitials?: string }
): string {
  const normalizedRole = String(role).trim().toLowerCase() as UserRole;
  const payload: TokenPayload = {
    uid: userId,
    email: claims?.email,
    fullName: claims?.fullName,
    role: normalizedRole,
    preferredLang: claims?.preferredLang,
    avatarInitials: claims?.avatarInitials,
    exp: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encodedPayload)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${encodedPayload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): TokenPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encodedPayload)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as TokenPayload;
    if (!payload.uid || !payload.role || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = await getDb();
  const row = await db
    .prepare(
      "SELECT id, email, full_name, role, preferred_lang, avatar_initials, is_active, account_status FROM users WHERE id = ?"
    )
    .get<{
      id: number;
      email: string;
      full_name: string;
      role: UserRole;
      preferred_lang: Language;
      avatar_initials: string;
      is_active: number;
      account_status?: string;
    }>(payload.uid);

  if (!row || !row.is_active || (row.account_status && row.account_status !== "ACTIVE")) {
    return null;
  }

  const role = String(row.role || "").trim().toLowerCase() as UserRole;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role,
    preferredLang: row.preferred_lang || "en",
    avatarInitials: row.avatar_initials || "IQ",
  };
}

export async function getLanguageCookie(): Promise<Language> {
  const cookieStore = await cookies();
  const val = cookieStore.get(LANG_COOKIE)?.value;
  if (val === "ur" || val === "ar" || val === "en") return val;
  return "en";
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_INSECURE_COOKIE !== "true",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function requireApiAuth(
  allowedRoles?: UserRole[]
): Promise<{ user: SessionUser } | { error: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      error: NextResponse.json({ error: "Forbidden: insufficient permissions" }, { status: 403 }),
    };
  }
  return { user };
}
