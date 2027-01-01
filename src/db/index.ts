import fs from "node:fs";
import path from "node:path";
import { createClient, type Client, type InArgs, type InValue } from "@libsql/client";
import { SCHEMA_SQL } from "./schema";
import { seedDatabase } from "./seed";
import { runMigrations } from "./migrations";

export type SqlValue = string | number | bigint | Uint8Array | ArrayBuffer | null;

export interface RunResult {
  lastInsertRowid: number;
  changes: number;
}

export interface PreparedStatement {
  get<T = Record<string, unknown>>(...args: SqlValue[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(...args: SqlValue[]): Promise<T[]>;
  run(...args: SqlValue[]): Promise<RunResult>;
}

export interface DbAdapter {
  prepare(sql: string): PreparedStatement;
  exec(sql: string): Promise<void>;
  isPersistentRemote: boolean;
  storageDescription: string;
}

function normalizeArgs(args: SqlValue[]): InArgs {
  return args.map((v) => (v === undefined ? null : (v as InValue)));
}

function rowToPlain<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(row)) {
    const val = row[key];
    out[key] = typeof val === "bigint" ? Number(val) : val;
  }
  return out as T;
}

function createAdapter(client: Client, isRemote: boolean, desc: string): DbAdapter {
  return {
    isPersistentRemote: isRemote,
    storageDescription: desc,
    prepare(sql: string): PreparedStatement {
      return {
        async get<T = Record<string, unknown>>(...args: SqlValue[]): Promise<T | undefined> {
          const rs = await client.execute({ sql, args: normalizeArgs(args) });
          const first = rs.rows[0] as unknown as Record<string, unknown> | undefined;
          return first ? rowToPlain<T>(first) : undefined;
        },
        async all<T = Record<string, unknown>>(...args: SqlValue[]): Promise<T[]> {
          const rs = await client.execute({ sql, args: normalizeArgs(args) });
          return rs.rows.map((r) => rowToPlain<T>(r as unknown as Record<string, unknown>));
        },
        async run(...args: SqlValue[]): Promise<RunResult> {
          const rs = await client.execute({ sql, args: normalizeArgs(args) });
          return {
            lastInsertRowid: rs.lastInsertRowid !== undefined ? Number(rs.lastInsertRowid) : 0,
            changes: Number(rs.rowsAffected || 0),
          };
        },
      };
    },
    async exec(sql: string): Promise<void> {
      // Split multi-statement SQL safely while skipping comments/empty statements
      await client.executeMultiple(sql);
    },
  };
}

const globalForDb = globalThis as unknown as {
  __iqraDbPromise?: Promise<DbAdapter>;
  __iqraDbWarned?: boolean;
};

function cleanEnv(val?: string): string {
  return (val || "").trim().replace(/^["']|["']$/g, "");
}

function resolveDbConnection(): { url: string; authToken?: string; isRemote: boolean; desc: string } {
  const isVercel = Boolean(process.env.VERCEL);
  const dbUrlCandidate = cleanEnv(process.env.DATABASE_URL);
  const remoteUrl =
    cleanEnv(process.env.TURSO_DATABASE_URL) ||
    cleanEnv(process.env.TURSO_URL) ||
    cleanEnv(process.env.LIBSQL_URL) ||
    (dbUrlCandidate &&
    (dbUrlCandidate.startsWith("libsql://") ||
      dbUrlCandidate.startsWith("https://") ||
      dbUrlCandidate.startsWith("http://"))
      ? dbUrlCandidate
      : "");

  const authToken =
    cleanEnv(process.env.TURSO_AUTH_TOKEN) ||
    cleanEnv(process.env.LIBSQL_AUTH_TOKEN) ||
    cleanEnv(process.env.DATABASE_AUTH_TOKEN) ||
    undefined;

  if (remoteUrl) {
    return {
      url: remoteUrl,
      authToken,
      isRemote: true,
      desc: "turso_libsql_remote",
    };
  }

  // Fallback for local dev or Vercel deployments without Turso configured yet
  const dataDir = isVercel ? "/tmp/data" : path.join(process.cwd(), "data");
  const dbPath =
    process.env.DATABASE_PATH && !process.env.DATABASE_PATH.startsWith("libsql://")
      ? process.env.DATABASE_PATH
      : path.join(dataDir, "iqra-lms.db");

  try {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (isVercel && !fs.existsSync(dbPath)) {
      const bundledDb = path.join(process.cwd(), "data", "iqra-lms.db");
      if (fs.existsSync(bundledDb)) {
        try {
          fs.copyFileSync(bundledDb, dbPath);
        } catch {
          // ignore read-only copy failure
        }
      }
    }
  } catch (err) {
    console.warn("[db] Directory setup warning:", err);
  }

  if (isVercel && !globalForDb.__iqraDbWarned) {
    globalForDb.__iqraDbWarned = true;
    console.warn(
      "[db] WARNING: TURSO_DATABASE_URL is not configured on Vercel. Falling back to ephemeral /tmp SQLite — add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel Environment Variables for persistent data across serverless instances."
    );
  }

  return {
    url: `file:${dbPath.replace(/\\/g, "/")}`,
    isRemote: false,
    desc: isVercel ? "vercel_tmp_ephemeral" : "local_sqlite_file",
  };
}

export function getDbStorageMode(): string {
  return resolveDbConnection().desc;
}

export async function getDb(): Promise<DbAdapter> {
  if (!globalForDb.__iqraDbPromise) {
    globalForDb.__iqraDbPromise = (async () => {
      const conn = resolveDbConnection();
      const client = createClient({
        url: conn.url,
        authToken: conn.authToken,
      });
      const db = createAdapter(client, conn.isRemote, conn.desc);

      // Avoid WAL PRAGMA error on remote Turso HTTP connections
      const schemaSql = conn.isRemote
        ? SCHEMA_SQL.replace(/PRAGMA\s+journal_mode\s*=\s*WAL;?/gi, "")
        : SCHEMA_SQL;

      await db.exec(schemaSql);
      await seedDatabase(db);
      await runMigrations(db);
      return db;
    })().catch((err) => {
      globalForDb.__iqraDbPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__iqraDbPromise;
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

export async function resetDbForExport(): Promise<Record<string, unknown[]>> {
  const db = await getDb();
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
    "course_sections",
    "course_lessons",
    "approval_history",
    "admission_history",
    "whatsapp_logs",
    "notifications",
  ];
  const snapshot: Record<string, unknown[]> = {};
  for (const t of tables) {
    if (t === "users") {
      snapshot[t] = await db
        .prepare(
          "SELECT id, email, username, full_name, role, phone, gender, country, preferred_lang, is_active, account_status, avatar_initials, bio, specialization, created_at, updated_at FROM users"
        )
        .all();
    } else {
      snapshot[t] = await db.prepare(`SELECT * FROM ${t}`).all();
    }
  }
  return snapshot;
}
