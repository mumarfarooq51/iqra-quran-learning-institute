import type { DatabaseSync } from "node:sqlite";

function addColumnIfMissing(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string
): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

export function runMigrations(db: DatabaseSync): void {
  // Security, Registration Approval & 2FA columns on users
  addColumnIfMissing(db, "users", "username", "TEXT");
  addColumnIfMissing(db, "users", "account_status", "TEXT NOT NULL DEFAULT 'ACTIVE'");
  addColumnIfMissing(db, "users", "rejection_reason", "TEXT");
  addColumnIfMissing(db, "users", "approved_by", "INTEGER REFERENCES users(id) ON DELETE SET NULL");
  addColumnIfMissing(db, "users", "approved_at", "TEXT");
  addColumnIfMissing(db, "users", "password_reset_token", "TEXT");
  addColumnIfMissing(db, "users", "password_reset_expires", "TEXT");
  addColumnIfMissing(db, "users", "two_factor_enabled", "INTEGER NOT NULL DEFAULT 0");
  addColumnIfMissing(db, "users", "two_factor_secret", "TEXT");

  // Extended Admission Application columns
  addColumnIfMissing(db, "admissions", "father_name", "TEXT");
  addColumnIfMissing(db, "admissions", "date_of_birth", "TEXT");
  addColumnIfMissing(db, "admissions", "whatsapp_number", "TEXT");
  addColumnIfMissing(db, "admissions", "address", "TEXT");
  addColumnIfMissing(db, "admissions", "previous_education", "TEXT");
  addColumnIfMissing(db, "admissions", "department", "TEXT");
  addColumnIfMissing(db, "admissions", "guardian_info", "TEXT");
  addColumnIfMissing(db, "admissions", "photo_url", "TEXT");
  addColumnIfMissing(db, "admissions", "documents_url", "TEXT");
  addColumnIfMissing(db, "admissions", "linked_user_id", "INTEGER REFERENCES users(id) ON DELETE SET NULL");
  addColumnIfMissing(db, "admissions", "decision_notes", "TEXT");

  // Upgrade users table CHECK constraint safely if librarian/department_head missing
  const usersSqlRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get() as { sql?: string } | undefined;
  if (usersSqlRow?.sql && !usersSqlRow.sql.includes("librarian")) {
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec(`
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
    `);
    db.exec("PRAGMA foreign_keys = ON;");
  }

  // Upgrade admissions CHECK constraint safely if INFO_REQUESTED / PENDING_REVIEW missing
  const admSqlRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'admissions'")
    .get() as { sql?: string } | undefined;
  if (admSqlRow?.sql && !admSqlRow.sql.includes("PENDING_REVIEW")) {
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec(`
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
        guardian_info TEXT,
        photo_url TEXT,
        documents_url TEXT,
        linked_user_id INTEGER,
        decision_notes TEXT
      );
      INSERT INTO admissions_new (
        id, application_no, student_name, age, gender, parent_name, email, phone, country, course_id,
        preferred_time, preferred_lang, prior_knowledge, notes, status, reviewed_by, reviewed_at, created_at,
        father_name, date_of_birth, whatsapp_number, address, previous_education, department, guardian_info,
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
        department, guardian_info, photo_url, documents_url, linked_user_id, decision_notes
      FROM admissions;
      DROP TABLE admissions;
      ALTER TABLE admissions_new RENAME TO admissions;
    `);
    db.exec("PRAGMA foreign_keys = ON;");
  }

  // Unique username index (only when username is populated)
  db.exec(`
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
  addColumnIfMissing(db, "courses", "thumbnail_url", "TEXT");
  addColumnIfMissing(db, "courses", "department", "TEXT NOT NULL DEFAULT 'Quran Studies'");
  addColumnIfMissing(db, "courses", "assigned_teacher_id", "INTEGER REFERENCES users(id) ON DELETE SET NULL");
  addColumnIfMissing(db, "courses", "duration_label", "TEXT NOT NULL DEFAULT '6 Months'");
  addColumnIfMissing(db, "courses", "start_date", "TEXT");
  addColumnIfMissing(db, "courses", "end_date", "TEXT");
  addColumnIfMissing(db, "courses", "is_free", "INTEGER NOT NULL DEFAULT 0");
  addColumnIfMissing(db, "courses", "max_students", "INTEGER NOT NULL DEFAULT 50");
  addColumnIfMissing(db, "courses", "requirements", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "courses", "learning_outcomes", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "courses", "course_language", "TEXT NOT NULL DEFAULT 'English / Urdu / Arabic'");
  addColumnIfMissing(db, "courses", "status", "TEXT NOT NULL DEFAULT 'published'");
  addColumnIfMissing(db, "courses", "updated_at", "TEXT");

  // Course Sections & Modules table
  db.exec(`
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

  // Ensure existing courses have populated metadata
  const existingTeachers = db
    .prepare("SELECT id, email FROM users WHERE role = 'teacher'")
    .all() as Array<{ id: number; email: string }>;
  const teacherByEmail = new Map(existingTeachers.map((t) => [t.email, t.id]));
  const tariqId = teacherByEmail.get("ustadh.tariq@iqraquran.edu") ?? existingTeachers[0]?.id ?? null;
  const ayeshaId = teacherByEmail.get("ustadha.ayesha@iqraquran.edu") ?? existingTeachers[0]?.id ?? null;
  const bilalId = teacherByEmail.get("ustadh.bilal@iqraquran.edu") ?? existingTeachers[0]?.id ?? null;

  const updates: Array<{
    code: string;
    dept: string;
    teacher: number | null;
    dur: string;
    lang: string;
    req: string;
    out: string;
  }> = [
    {
      code: "IQR-101",
      dept: "Foundational Quran",
      teacher: ayeshaId,
      dur: "4 Months",
      lang: "Urdu / English / Arabic",
      req: "No prior Arabic reading required; suitable for ages 4+ and adult beginners.",
      out: "Recognize all Arabic letters, master basic Makharij, read joined words with Harakat & Tanween fluently.",
    },
    {
      code: "IQR-201",
      dept: "Quran Recitation",
      teacher: ayeshaId,
      dur: "12 Months",
      lang: "Urdu / English",
      req: "Completion of Noorani Qaida or equivalent letter recognition.",
      out: "Recite the entire Holy Quran fluently with accurate stopping signs (Waqf) and confident pronunciation.",
    },
    {
      code: "IQR-301",
      dept: "Hifz Department",
      teacher: tariqId,
      dur: "36 Months",
      lang: "Urdu / English / Arabic",
      req: "Fluent Nazra reading and commitment to daily revision time.",
      out: "Memorize the Holy Quran with strong Sabaq, Sabqi, and Manzil retention verified by quarterly assessments.",
    },
    {
      code: "IQR-205",
      dept: "Tajweed & Qira'at",
      teacher: tariqId,
      dur: "6 Months",
      lang: "English / Urdu / Arabic",
      req: "Basic ability to read Arabic Mushaf text.",
      out: "Apply Noon/Meem Sakinah, Sifaat, Tafkheem, Tarqeeq, and Madd rules accurately in live recitation.",
    },
    {
      code: "IQR-401",
      dept: "Arabic Language",
      teacher: bilalId,
      dur: "9 Months",
      lang: "Arabic / English / Urdu",
      req: "Basic Quran reading familiarity.",
      out: "Understand high-frequency Quranic vocabulary, nominal/verbal sentences, and foundational Nahw & Sarf.",
    },
    {
      code: "IQR-501",
      dept: "Islamic Studies",
      teacher: bilalId,
      dur: "8 Months",
      lang: "English / Urdu / Arabic",
      req: "Open to all levels.",
      out: "Gain authentic understanding of Juz Amma Tafseer, Seerah lessons, daily Sunnah adab, and practical Fiqh.",
    },
  ];

  const updateStmt = db.prepare(`
    UPDATE courses
    SET department = CASE WHEN department = 'Quran Studies' THEN ? ELSE department END,
        assigned_teacher_id = COALESCE(assigned_teacher_id, ?),
        duration_label = CASE WHEN duration_label = '6 Months' AND ? != '6 Months' THEN ? ELSE duration_label END,
        course_language = CASE WHEN course_language = 'English / Urdu / Arabic' THEN ? ELSE course_language END,
        requirements = CASE WHEN requirements = '' THEN ? ELSE requirements END,
        learning_outcomes = CASE WHEN learning_outcomes = '' THEN ? ELSE learning_outcomes END,
        start_date = COALESCE(start_date, '2026-09-01'),
        end_date = COALESCE(end_date, '2027-08-31')
    WHERE code = ?
  `);

  for (const u of updates) {
    updateStmt.run(u.dept, u.teacher, u.dur, u.dur, u.lang, u.req, u.out, u.code);
  }

  // Seed initial structured curriculum sections/lessons once
  const sectionCount = (db.prepare("SELECT COUNT(*) as c FROM course_sections").get() as { c: number }).c;
  if (sectionCount === 0) {
    const courses = db.prepare("SELECT id, code FROM courses").all() as Array<{ id: number; code: string }>;
    const byCode = new Map(courses.map((c) => [c.code, c.id]));

    const addSection = db.prepare(
      "INSERT INTO course_sections (course_id, title, section_type, description, sort_order) VALUES (?, ?, ?, ?, ?)"
    );
    const addLesson = db.prepare(
      "INSERT INTO course_lessons (course_id, section_id, title, lesson_type, content_text, resource_url, duration_minutes, is_preview, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );

    const hifzId = byCode.get("IQR-301");
    if (hifzId) {
      const s1 = Number(
        addSection.run(hifzId, "Module 1: Hifz Foundation & Revision System", "module", "Core methodology for Sabaq, Sabqi, and Manzil.", 1).lastInsertRowid
      );
      addLesson.run(hifzId, s1, "Welcome & Setting Daily Memorization Goals", "video", "Orientation on daily Fajr memorization routine and parent partnership.", "https://meet.iqraquran.edu/orientation-hifz", 18, 1, 1);
      addLesson.run(hifzId, s1, "Sabaq–Sabqi–Manzil Tracking Guide", "pdf", "Downloadable weekly revision planner for Hifz students and parents.", "", 10, 1, 2);
      addLesson.run(hifzId, s1, "Audio Model: Surah Al-Mulk (Ayah 1–14)", "audio", "Slow recitation model for accurate Makharij repetition.", "", 12, 0, 3);
      addLesson.run(hifzId, s1, "Oral Placement Assessment", "exam", "Live recitation evaluation with Qari Tariq Mehmood.", "", 20, 0, 4);

      const s2 = Number(
        addSection.run(hifzId, "Module 2: Juz 30 & Juz 29 Milestones", "module", "Structured memorization checkpoints.", 2).lastInsertRowid
      );
      addLesson.run(hifzId, s2, "Surah Al-Mulk Memorization Check", "assignment", "Recite Ayahs 1–30 fluently without pauses.", "", 25, 0, 1);
      addLesson.run(hifzId, s2, "Quarterly Hifz Retention Quiz", "quiz", "Ayah order and mutashabihat recall quiz.", "", 15, 0, 2);
    }

    const qaidaId = byCode.get("IQR-101");
    if (qaidaId) {
      const s1 = Number(
        addSection.run(qaidaId, "Section 1: Individual Arabic Letters (Mufradat)", "section", "Alphabet recognition and throat/tongue articulation points.", 1).lastInsertRowid
      );
      addLesson.run(qaidaId, s1, "Lesson 1: Mufradat Overview & Shapes", "lesson", "Interactive recognition of all 29 Arabic letters.", "", 20, 1, 1);
      addLesson.run(qaidaId, s1, "Noorani Qaida Workbook (Part 1)", "document", "Printable practice worksheet for home tracing.", "", 10, 1, 2);
      addLesson.run(qaidaId, s1, "Pronunciation Drill Audio", "audio", "Listen and repeat heavy vs light letters.", "", 14, 0, 3);
    }
  }
}
