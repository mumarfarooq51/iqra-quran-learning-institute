import { NextResponse } from "next/server";
import { resetDbForExport } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth(["super_admin"]);
  if ("error" in auth) return auth.error;

  const snapshot = await resetDbForExport();
  await logAudit(auth.user, "BACKUP_EXPORTED", "database", "snapshot", "Downloaded JSON snapshot backup of centralized database.");

  return new NextResponse(
    JSON.stringify(
      {
        institution: "IQRA QURAN LEARNING INSTITUTE",
        exportedAt: new Date().toISOString(),
        exportedBy: auth.user.email,
        tables: snapshot,
      },
      null,
      2
    ),
    {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="iqra-lms-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    }
  );
}
