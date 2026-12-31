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

export function getDataDir(): string {
  return process.env.VERCEL ? "/tmp/data" : path.join(process.cwd(), "data");
}

function ensureDir(dir: string): boolean {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return true;
  } catch (err) {
    console.warn(`[db] Unable to create directory "${dir}":`, err);
    return false;
  }
}

export function getDb(): DatabaseSync {
  if (globalForDb.__iqraDb) {
    if (!globalForDb.__iqraMigrated) {
      runMigrations(globalForDb.__iqraDb);
      globalForDb.__iqraMigrated = true;
    }
    return globalForDb.__iqraDb;
  }

  const isVercel = Boolean(process.env.VERCEL);
  const dataDir = getDataDir();
  let dbPath =
    process.env.DATABASE_PATH || path.join(dataDir, "iqra-lms.db");

  // If on Vercel and a read-only bundled DB exists in /var/task/data, copy it once to writable /tmp/data
  if (isVercel && !process.env.DATABASE_PATH) {
    const bundledDb = path.join(process.cwd(), "data", "iqra-lms.db");
    if (ensureDir(dataDir) && !fs.existsSync(dbPath) && fs.existsSync(bundledDb)) {
      try {
        fs.copyFileSync(bundledDb, dbPath);
      } catch (err) {
        console.warn("[db] Could not copy bundled database to /tmp/data:", err);
      }
    }
  }

  let db: DatabaseSync;
  const dir = path.dirname(dbPath);
  if (ensureDir(dir)) {
    try {
      db = new DatabaseSync(dbPath);
    } catch (err) {
      console.warn(`[db] Failed opening SQLite at "${dbPath}", falling back to /tmp/data:`, err);
      const fallbackDir = "/tmp/data";
      dbPath = path.join(fallbackDir, "iqra-lms.db");
      db = ensureDir(fallbackDir) ? new DatabaseSync(dbPath) : new DatabaseSync(":memory:");
    }
  } else {
    const fallbackDir = "/tmp/data";
    dbPath = path.join(fallbackDir, "iqra-lms.db");
    db = ensureDir(fallbackDir) ? new DatabaseSync(dbPath) : new DatabaseSync(":memory:");
  }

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
