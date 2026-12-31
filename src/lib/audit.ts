import { getDb } from "@/db";
import type { SessionUser } from "@/types";

export async function logAudit(
  user: SessionUser | null,
  action: string,
  entityType: string,
  entityId: string | number | null,
  details: string
): Promise<void> {
  try {
    const db = await getDb();
    await db
      .prepare(
        `INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        user?.id ?? null,
        user?.email ?? "anonymous",
        user?.role ?? "public",
        action,
        entityType,
        entityId !== null ? String(entityId) : null,
        details
      );
  } catch (err) {
    console.error("Audit log failed:", err);
  }
}
