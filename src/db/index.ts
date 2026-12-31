import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "./schema";
import { seedDatabase } from "./seed";
import { runMigrations } from "./migrations";

const globalForDb = globalThis as unknown as {
  __iqraDb?: DatabaseSync;
  __iqraMigrated?: boolean;
};

export function getDb(): DatabaseSync {
  if (globalForDb.__iqraDb) {
    if (!globalForDb.__iqraMigrated) {
      runMigrations(globalForDb.__iqraDb);
      globalForDb.__iqraMigrated = true;
    }
    return globalForDb.__iqraDb;
  }

  const dbPath =
    process.env.DATABASE_PATH || path.join(process.cwd(), "data", "iqra-lms.db");
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(SCHEMA_SQL);
  seedDatabase(db);
  runMigrations(db);

  globalForDb.__iqraDb = db;
  globalForDb.__iqraMigrated = true;
  return db;
}

export function toPlain<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => toPlain(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    return { ...(value as Record<string, unknown>) } as T;
  }
  return value;
}

export function resetDbForExport(): Record<string, unknown[]> {
  const db = getDb();
  const tables = [
    "settings",
    "users",
    "parent_student",
    "courses",
    "classes",
    "enrollments",
    "attendance",
    "quran_progress",
    "assignments",
    "submissions",
    "invoices",
    "payments",
    "expenses",
    "admissions",
    "announcements",
    "messages",
    "inquiries",
    "certificates",
    "audit_logs",
  ];
  const snapshot: Record<string, unknown[]> = {};
  for (const t of tables) {
    if (t === "users") {
      snapshot[t] = db
        .prepare(
          "SELECT id, email, full_name, role, phone, gender, country, preferred_lang, is_active, avatar_initials, bio, specialization, created_at, updated_at FROM users"
        )
        .all();
    } else {
      snapshot[t] = db.prepare(`SELECT * FROM ${t}`).all();
    }
  }
  return snapshot;
}
