import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "iqra_session";

const ROLE_HOME: Record<string, string> = {
  super_admin: "/portal/super-admin",
  admin: "/portal/admin",
  teacher: "/portal/teacher",
  student: "/portal/student",
  parent: "/portal/parent",
  accountant: "/portal/accountant",
  librarian: "/portal/student",
  department_head: "/portal/admin",
};

const PORTAL_ALLOWED_ROLES: Array<{ prefix: string; roles: string[] }> = [
  { prefix: "/portal/super-admin", roles: ["super_admin"] },
  { prefix: "/portal/admin", roles: ["admin", "super_admin", "department_head"] },
  { prefix: "/portal/teacher", roles: ["teacher", "admin", "super_admin"] },
  { prefix: "/portal/accountant", roles: ["accountant", "admin", "super_admin"] },
  { prefix: "/portal/parent", roles: ["parent", "admin", "super_admin"] },
  { prefix: "/portal/student", roles: ["student", "librarian", "admin", "super_admin"] },
];

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padded = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let str = "";
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function verifyEdgeToken(token: string): Promise<{ uid: number; role: string; exp: number } | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;

  const configured =
    process.env.AUTH_SECRET ||
    process.env.JWT_SECRET ||
    process.env.SESSION_SECRET;
  const secret =
    configured && configured.length >= 16
      ? configured
      : "iqra-dev-session-secret-change-in-production-2026";

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encodedPayload));
    const expectedSig = uint8ArrayToBase64Url(new Uint8Array(mac));
    if (expectedSig !== sig) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(encodedPayload));
    const payload = JSON.parse(payloadJson) as { uid?: number; role?: string; exp?: number };
    if (!payload.uid || !payload.role || !payload.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    const role = String(payload.role).trim().toLowerCase();
    return { uid: payload.uid, role, exp: payload.exp };
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!pathname.startsWith("/portal")) return NextResponse.next();

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const payload = token ? await verifyEdgeToken(token) : null;

  if (!payload) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  for (const rule of PORTAL_ALLOWED_ROLES) {
    if (pathname === rule.prefix || pathname.startsWith(rule.prefix + "/")) {
      if (!rule.roles.includes(payload.role)) {
        const home = ROLE_HOME[payload.role] || "/login";
        return NextResponse.redirect(new URL(home, req.url));
      }
      break;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/portal/:path*"],
};
