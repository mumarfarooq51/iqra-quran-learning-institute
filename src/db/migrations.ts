import type { DbAdapter } from "./index";

async function addColumnIfMissing(
  db: DbAdapter,
  table: string,
  column: string,
  definition: string
): Promise<void> {
  const cols = await db.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>();
  if (!cols.some((c) => c.name === column)) {
    await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

export async function runMigrations(db: DbAdapter): Promise<void> {
  // Security, Registration Approval & 2FA columns on users
  await addColumnIfMissing(db, "users", "username", "TEXT");
  await addColumnIfMissing(db, "users", "account_status", "TEXT NOT NULL DEFAULT 'ACTIVE'");
  await addColumnIfMissing(db, "users", "rejection_reason", "TEXT");
  await addColumnIfMissing(db, "users", "approved_by", "INTEGER REFERENCES users(id) ON DELETE SET NULL");
  await addColumnIfMissing(db, "users", "approved_at", "TEXT");
  await addColumnIfMissing(db, "users", "password_reset_token", "TEXT");
  await addColumnIfMissing(db, "users", "password_reset_expires", "TEXT");
  await addColumnIfMissing(db, "users", "two_factor_enabled", "INTEGER NOT NULL DEFAULT 0");
  await addColumnIfMissing(db, "users", "two_factor_secret", "TEXT");

  // Extended Admission Application columns
  await addColumnIfMissing(db, "admissions", "father_name", "TEXT");
  await addColumnIfMissing(db, "admissions", "date_of_birth", "TEXT");
  await addColumnIfMissing(db, "admissions", "whatsapp_number", "TEXT");
  await addColumnIfMissing(db, "admissions", "address", "TEXT");
  await addColumnIfMissing(db, "admissions", "previous_education", "TEXT");
  await addColumnIfMissing(db, "admissions", "department", "TEXT");
  await addColumnIfMissing(db, "admissions", "desired_course", "TEXT");
  await addColumnIfMissing(db, "admissions", "guardian_info", "TEXT");
  await addColumnIfMissing(db, "admissions", "photo_url", "TEXT");
  await addColumnIfMissing(db, "admissions", "documents_url", "TEXT");
  await addColumnIfMissing(db, "admissions", "linked_user_id", "INTEGER REFERENCES users(id) ON DELETE SET NULL");
  await addColumnIfMissing(db, "admissions", "decision_notes", "TEXT");

  // Upgrade users table CHECK constraint safely if librarian/department_head missing
  const usersSqlRow = await db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get<{ sql?: string }>();
  if (usersSqlRow?.sql && !usersSqlRow.sql.includes("librarian")) {
    await db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'teacher', 'student', 'parent', 'accountant', 'librarian', 'department_head')),
        phone TEXT,
        gender TEXT,
        country TEXT,
        preferred_lang TEXT NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'ur', 'ar')),
        is_active INTEGER NOT NULL DEFAULT 1,
        avatar_initials TEXT NOT NULL DEFAULT 'IQ',
        bio TEXT,
        specialization TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        username TEXT,
        account_status TEXT NOT NULL DEFAULT 'ACTIVE',
        rejection_reason TEXT,
        approved_by INTEGER,
        approved_at TEXT,
        password_reset_token TEXT,
        password_reset_expires TEXT,
        two_factor_enabled INTEGER NOT NULL DEFAULT 0,
        two_factor_secret TEXT
      );
      INSERT INTO users_new (
        id, email, password_hash, full_name, role, phone, gender, country, preferred_lang, is_active,
        avatar_initials, bio, specialization, created_at, updated_at, username, account_status,
        rejection_reason, approved_by, approved_at, password_reset_token, password_reset_expires,
        two_factor_enabled, two_factor_secret
      )
      SELECT
        id, email, password_hash, full_name, role, phone, gender, country, preferred_lang, is_active,
        avatar_initials, bio, specialization, created_at, updated_at, username, account_status,
        rejection_reason, approved_by, approved_at, password_reset_token, password_reset_expires,
        two_factor_enabled, two_factor_secret
      FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
      CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
      PRAGMA foreign_keys = ON;
    `);
  }

  // Upgrade admissions CHECK constraint safely if PENDING_REVIEW missing
  const admSqlRow = await db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'admissions'")
    .get<{ sql?: string }>();
  if (admSqlRow?.sql && !admSqlRow.sql.includes("PENDING_REVIEW")) {
    await db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE admissions_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        application_no TEXT NOT NULL UNIQUE,
        student_name TEXT NOT NULL,
        age INTEGER,
        gender TEXT,
        parent_name TEXT,
        email TEXT,
        phone TEXT NOT NULL,
        country TEXT,
        course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
        preferred_time TEXT,
        preferred_lang TEXT NOT NULL DEFAULT 'en',
        prior_knowledge TEXT,
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
        reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        reviewed_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        father_name TEXT,
        date_of_birth TEXT,
        whatsapp_number TEXT,
        address TEXT,
        previous_education TEXT,
        department TEXT,
        desired_course TEXT,
        guardian_info TEXT,
        photo_url TEXT,
        documents_url TEXT,
        linked_user_id INTEGER,
        decision_notes TEXT
      );
      INSERT INTO admissions_new (
        id, application_no, student_name, age, gender, parent_name, email, phone, country, course_id,
        preferred_time, preferred_lang, prior_knowledge, notes, status, reviewed_by, reviewed_at, created_at,
        father_name, date_of_birth, whatsapp_number, address, previous_education, department, desired_course, guardian_info,
        photo_url, documents_url, linked_user_id, decision_notes
      )
      SELECT
        id, application_no, student_name, age, gender, parent_name, email, phone, country, course_id,
        preferred_time, preferred_lang, prior_knowledge, notes,
        CASE WHEN status = 'pending' THEN 'PENDING_REVIEW'
             WHEN status = 'approved' THEN 'APPROVED'
             WHEN status = 'rejected' THEN 'REJECTED'
             ELSE status END,
        reviewed_by, reviewed_at, created_at,
        COALESCE(father_name, parent_name), date_of_birth, COALESCE(whatsapp_number, phone), address, previous_education,
        department, desired_course, guardian_info, photo_url, documents_url, linked_user_id, decision_notes
      FROM admissions;
      DROP TABLE admissions;
      ALTER TABLE admissions_new RENAME TO admissions;
      PRAGMA foreign_keys = ON;
    `);
  }

  await db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique ON users(LOWER(username)) WHERE username IS NOT NULL AND username != '';
    CREATE INDEX IF NOT EXISTS idx_users_status ON users(account_status);

    CREATE TABLE IF NOT EXISTS approval_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_email TEXT,
      action TEXT NOT NULL CHECK (action IN ('REGISTERED', 'APPROVED', 'REJECTED', 'SUSPENDED', 'ACTIVATED')),
      reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admission_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admission_id INTEGER NOT NULL REFERENCES admissions(id) ON DELETE CASCADE,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_email TEXT,
      status TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS whatsapp_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      phone_number_id TEXT,
      business_account_id TEXT,
      access_token_encrypted TEXT,
      admin_whatsapp_number TEXT,
      template_name TEXT,
      template_language TEXT DEFAULT 'en_US',
      webhook_verify_token TEXT,
      is_enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS whatsapp_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dedupe_key TEXT NOT NULL UNIQUE,
      admission_id INTEGER REFERENCES admissions(id) ON DELETE SET NULL,
      recipient TEXT NOT NULL,
      notification_type TEXT NOT NULL CHECK (notification_type IN ('admin_alert', 'applicant_confirm', 'decision', 'test')),
      message_body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
      provider_message_id TEXT,
      error_message TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Non-destructive column additions on courses table
  await addColumnIfMissing(db, "courses", "thumbnail_url", "TEXT");
  await addColumnIfMissing(db, "courses", "department", "TEXT NOT NULL DEFAULT 'Quran Studies'");
  await addColumnIfMissing(db, "courses", "assigned_teacher_id", "INTEGER REFERENCES users(id) ON DELETE SET NULL");
  await addColumnIfMissing(db, "courses", "duration_label", "TEXT NOT NULL DEFAULT '6 Months'");
  await addColumnIfMissing(db, "courses", "start_date", "TEXT");
  await addColumnIfMissing(db, "courses", "end_date", "TEXT");
  await addColumnIfMissing(db, "courses", "is_free", "INTEGER NOT NULL DEFAULT 0");
  await addColumnIfMissing(db, "courses", "max_students", "INTEGER NOT NULL DEFAULT 50");
  await addColumnIfMissing(db, "courses", "requirements", "TEXT NOT NULL DEFAULT ''");
  await addColumnIfMissing(db, "courses", "learning_outcomes", "TEXT NOT NULL DEFAULT ''");
  await addColumnIfMissing(db, "courses", "course_language", "TEXT NOT NULL DEFAULT 'English / Urdu / Arabic'");
  await addColumnIfMissing(db, "courses", "status", "TEXT NOT NULL DEFAULT 'published'");
  await addColumnIfMissing(db, "courses", "updated_at", "TEXT");

  await db.exec(`
    CREATE TABLE IF NOT EXISTS course_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      section_type TEXT NOT NULL DEFAULT 'section' CHECK (section_type IN ('section', 'module')),
      description TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS course_lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      section_id INTEGER NOT NULL REFERENCES course_sections(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      lesson_type TEXT NOT NULL DEFAULT 'lesson' CHECK (lesson_type IN ('lesson', 'video', 'audio', 'pdf', 'document', 'assignment', 'quiz', 'exam')),
      content_text TEXT,
      resource_url TEXT,
      duration_minutes INTEGER,
      is_preview INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_sections_course ON course_sections(course_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_lessons_section ON course_lessons(section_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_courses_status ON courses(status);
  `);

  const sectionCountRow = await db
    .prepare("SELECT COUNT(*) as c FROM course_sections")
    .get<{ c: number }>();
  if ((sectionCountRow?.c || 0) === 0) {
    const courses = await db.prepare("SELECT id, code FROM courses").all<{ id: number; code: string }>();
    const byCode = new Map(courses.map((c) => [c.code, c.id]));

    const hifzId = byCode.get("IQR-301");
    if (hifzId) {
      const s1 = (
        await db
          .prepare("INSERT INTO course_sections (course_id, title, section_type, description, sort_order) VALUES (?, ?, ?, ?, ?)")
          .run(hifzId, "Module 1: Hifz Foundation & Revision System", "module", "Core methodology for Sabaq, Sabqi, and Manzil.", 1)
      ).lastInsertRowid;
      await db
        .prepare("INSERT INTO course_lessons (course_id, section_id, title, lesson_type, content_text, resource_url, duration_minutes, is_preview, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(hifzId, s1, "Welcome & Setting Daily Memorization Goals", "video", "Orientation on daily Fajr memorization routine and parent partnership.", "https://meet.iqraquran.edu/orientation-hifz", 18, 1, 1);
      await db
        .prepare("INSERT INTO course_lessons (course_id, section_id, title, lesson_type, content_text, resource_url, duration_minutes, is_preview, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(hifzId, s1, "Sabaq–Sabqi–Manzil Tracking Guide", "pdf", "Downloadable weekly revision planner for Hifz students and parents.", "", 10, 1, 2);
    }

    const qaidaId = byCode.get("IQR-101");
    if (qaidaId) {
      const s1 = (
        await db
          .prepare("INSERT INTO course_sections (course_id, title, section_type, description, sort_order) VALUES (?, ?, ?, ?, ?)")
          .run(qaidaId, "Section 1: Individual Arabic Letters (Mufradat)", "section", "Alphabet recognition and throat/tongue articulation points.", 1)
      ).lastInsertRowid;
      await db
        .prepare("INSERT INTO course_lessons (course_id, section_id, title, lesson_type, content_text, resource_url, duration_minutes, is_preview, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(qaidaId, s1, "Lesson 1: Mufradat Overview & Shapes", "lesson", "Interactive recognition of all 29 Arabic letters.", "", 20, 1, 1);
    }
  }

  // Update legacy default super admin display name if unchanged
  await db
    .prepare(
      "UPDATE users SET full_name = ?, avatar_initials = ?, updated_at = datetime('now') WHERE role = 'super_admin' AND full_name = ?"
    )
    .run("Molana Ali Haider", "MH", "Dr. Mahmood Al-Qasimi");

  // Update legacy default contact phone / WhatsApp if unchanged
  await db
    .prepare(
      "UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = 'contact_phone' AND value = ?"
    )
    .run("03351341346", "+92 300 482 1950");
  await db
    .prepare(
      "UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = 'whatsapp' AND value = ?"
    )
    .run("+923351341346", "+923004821950");

  // Update legacy default campus address if unchanged
  await db
    .prepare(
      "UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = 'address_en' AND value = ?"
    )
    .run(
      "Thana Road, Jatoi, District Muzaffargarh",
      "Suite 402, Al-Noor Academic Center, Gulberg III, Lahore & Global Online Campus"
    );
  await db
    .prepare(
      "UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = 'address_ur' AND value = ?"
    )
    .run(
      "تھانہ روڈ، جتوئی، ضلع مظفرگڑھ",
      "سوٹ 402، النور اکیڈمک سینٹر، گلبرگ 3، لاہور اور گلوبل آن لائن کیمپس"
    );
  await db
    .prepare(
      "UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = 'address_ar' AND value = ?"
    )
    .run(
      "طريق تهانه، جتوي، مديرية مظفرغره",
      "مكتب 402، مركز النور الأكاديمي، لاهور والحرم الإلكتروني العالمي"
    );
}
