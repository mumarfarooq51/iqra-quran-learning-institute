import type { DbAdapter } from "./index";
import { hashPassword } from "../lib/password";
import { getInitials } from "../lib/utils";

function daysAgo(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

function daysFromNow(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function currentMonth(offset = 0): string {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 7);
}

export async function seedDatabase(db: DbAdapter): Promise<void> {
  const existing = await db.prepare("SELECT COUNT(*) as cnt FROM users").get<{ cnt: number }>();
  if ((existing?.cnt || 0) > 0) return;

  const insertSetting = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
  const settingsData: Array<[string, string]> = [
    ["institute_name_en", "IQRA QURAN LEARNING INSTITUTE"],
    ["institute_name_ur", "اقرا قرآن لرننگ انسٹیٹیوٹ"],
    ["institute_name_ar", "معهد إقرأ لتعليم القرآن"],
    ["tagline_en", "Read in the name of your Lord — Authentic Quranic & Islamic Education Worldwide"],
    ["tagline_ur", "پڑھیے اپنے رب کے نام سے — دنیا بھر میں مستند قرآنی اور اسلامی تعلیم"],
    ["tagline_ar", "اقرأ باسم ربك — تعليم قرآني وإسلامي أصيل حول العالم"],
    ["contact_email", "admissions@iqraquran.edu"],
    ["contact_phone", "+92 300 482 1950"],
    ["whatsapp", "+923004821950"],
    ["address_en", "Suite 402, Al-Noor Academic Center, Gulberg III, Lahore & Global Online Campus"],
    ["address_ur", "سوٹ 402، النور اکیڈمک سینٹر، گلبرگ 3، لاہور اور گلوبل آن لائن کیمپس"],
    ["address_ar", "مكتب 402، مركز النور الأكاديمي، لاهور والحرم الإلكتروني العالمي"],
    ["academic_term", "Spring–Summer 2026–2027"],
    ["currency", "PKR"],
    ["currency_symbol", "Rs"],
    ["admissions_open", "true"],
    ["timezone", "PKT (UTC+5)"],
    ["founded_year", "2016"],
  ];
  for (const [k, v] of settingsData) await insertSetting.run(k, v);

  const demoPassHash = hashPassword(process.env.SEED_DEMO_PASSWORD || "Password@123");
  const superAdminEmail = (process.env.SUPER_ADMIN_EMAIL || "superadmin@iqraquran.edu").trim().toLowerCase();
  const superAdminPassHash = process.env.SUPER_ADMIN_PASSWORD
    ? hashPassword(process.env.SUPER_ADMIN_PASSWORD)
    : demoPassHash;

  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, full_name, role, phone, gender, country, preferred_lang, is_active, avatar_initials, bio, specialization)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `);

  const addUser = async (
    email: string,
    name: string,
    role: string,
    phone: string,
    gender: string,
    country: string,
    lang: string,
    bio: string | null = null,
    specialization: string | null = null,
    hash = demoPassHash
  ): Promise<number> => {
    const res = await insertUser.run(
      email.trim().toLowerCase(),
      hash,
      name,
      role,
      phone,
      gender,
      country,
      lang,
      getInitials(name),
      bio,
      specialization
    );
    return res.lastInsertRowid;
  };

  const superAdminId = await addUser(
    superAdminEmail,
    "Dr. Mahmood Al-Qasimi",
    "super_admin",
    "+92 300 100 0001",
    "Male",
    "Pakistan",
    "en",
    "Founder & Dean of Iqra Quran Learning Institute.",
    "Executive Leadership & Curriculum Oversight",
    superAdminPassHash
  );

  if (process.env.NODE_ENV === "production") {
    await db.prepare(
      "INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details) VALUES (?, ?, 'super_admin', 'SYSTEM_INITIALIZED', 'system', '1', 'Production database initialized.')"
    ).run(superAdminId, superAdminEmail);
    return;
  }

  const adminId = await addUser("admin@iqraquran.edu", "Hafiz Salman Rasheed", "admin", "+92 300 100 0002", "Male", "Pakistan", "en", "Academic Director overseeing admissions and scheduling.", "Academic Administration");
  const accountantId = await addUser("accountant@iqraquran.edu", "Imran Siddiqui", "accountant", "+92 300 100 0003", "Male", "Pakistan", "en", "Certified financial administrator.", "Finance & Billing");
  const teacherTariqId = await addUser("ustadh.tariq@iqraquran.edu", "Qari Tariq Mehmood", "teacher", "+92 301 555 0101", "Male", "Pakistan", "ur", "Ijazah-certified Qari in Hafs 'an 'Asim.", "Hifz-ul-Quran & Applied Tajweed");
  const teacherAyeshaId = await addUser("ustadha.ayesha@iqraquran.edu", "Ustadha Ayesha Noor", "teacher", "+92 302 555 0102", "Female", "United Kingdom", "en", "Specialist in Noorani Qaida and Nazra.", "Noorani Qaida & Nazra");
  const teacherBilalId = await addUser("ustadh.bilal@iqraquran.edu", "Ustadh Bilal Al-Haddad", "teacher", "+971 50 555 0103", "Male", "UAE", "ar", "Al-Azhar graduate specializing in Quranic Arabic & Tafseer.", "Quranic Arabic & Tafseer");
  const parentAhmedId = await addUser("parent.ahmed@iqraquran.edu", "Ahmed Raza Khan", "parent", "+44 7700 900112", "Male", "United Kingdom", "en");
  const parentFarooqId = await addUser("parent.farooq@iqraquran.edu", "Farooq Al-Mansoor", "parent", "+1 312 555 0194", "Male", "United States", "ur");
  const studentZaidId = await addUser("zaid.ahmed@iqraquran.edu", "Zaid Ahmed Khan", "student", "+44 7700 900112", "Male", "United Kingdom", "en");
  const studentFatimaId = await addUser("fatima.zahra@iqraquran.edu", "Fatima Zahra Khan", "student", "+44 7700 900112", "Female", "United Kingdom", "en");
  const studentOmarId = await addUser("omar.farooq@iqraquran.edu", "Omar Farooq", "student", "+1 312 555 0194", "Male", "United States", "ur");
  const studentMaryamId = await addUser("maryam.siddiqui@iqraquran.edu", "Maryam Siddiqui", "student", "+971 55 442 0188", "Female", "UAE", "ar");

  await db.prepare("INSERT INTO parent_student (parent_id, student_id, relationship) VALUES (?, ?, ?)").run(parentAhmedId, studentZaidId, "Father");
  await db.prepare("INSERT INTO parent_student (parent_id, student_id, relationship) VALUES (?, ?, ?)").run(parentAhmedId, studentFatimaId, "Father");
  await db.prepare("INSERT INTO parent_student (parent_id, student_id, relationship) VALUES (?, ?, ?)").run(parentFarooqId, studentOmarId, "Father");

  const insertCourse = db.prepare(`
    INSERT INTO courses (code, slug, title_en, title_ur, title_ar, description_en, description_ur, description_ar, category, level, duration_months, sessions_per_week, monthly_fee, syllabus_json, is_featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const cQaida = (await insertCourse.run("IQR-101", "noorani-qaida", "Noorani Qaida Foundation", "نورانی قاعدہ فاؤنڈیشن", "القاعدة النورانية التأسيسية", "Build a rock-solid foundation in Arabic alphabet recognition, Makharij, and word joining.", "حروف تہجی کی پہچان، مخارج اور الفاظ ملانے کی مضبوط بنیاد قائم کریں۔", "بناء أساس متين في الحروف الهجائية ومخارجها.", "qaida", "beginner", 4, 5, 40, JSON.stringify(["Individual letters & Makharij", "Harakat & Tanween", "Sukoon & Madd rules"]))).lastInsertRowid;
  const cNazra = (await insertCourse.run("IQR-201", "nazra-quran-reading", "Nazra Quran Reading with Fluency", "ناظرہ قرآن روانگی کے ساتھ", "تلاوة القرآن نظراً بطلاقة", "Structured daily Quran reading with proper pronunciation and Waqf.", "درست تلفظ اور رموز اوقاف کے ساتھ مکمل قرآن پاک کی روزانہ تلاوت۔", "تلاوة منتظمة للقرآن الكريم مع إتقان النطق والوقف.", "nazra", "beginner", 12, 5, 50, JSON.stringify(["Juz Amma fluency", "Waqf & Ibtida signs", "Full Quran reading"]))).lastInsertRowid;
  const cHifz = (await insertCourse.run("IQR-301", "hifz-ul-quran", "Hifz-ul-Quran Memorization Program", "حفظ القرآن الکریم پروگرام", "برنامج تحفيظ القرآن الكريم", "Three-tier Sabaq, Sabqi, and Manzil memorization track with daily revision logs.", "سبق، سبقی اور منزل نظام جس میں روزانہ مراجعہ لاگ اور والدین کی نگرانی شامل ہے۔", "برنامج بثلاث مستويات: السبَق، السَّبقي، والمنزل مع متابعة يومية.", "hifz", "intermediate", 36, 5, 75, JSON.stringify(["Daily Sabaq targets", "7-day Sabqi cycle", "Manzil rotation"]))).lastInsertRowid;
  const cTajweed = (await insertCourse.run("IQR-205", "applied-tajweed-mastery", "Applied Tajweed & Makharij Mastery", "تجوید و مخارج مہارت کورس", "إتقان التجويد التطبيقي والمخارج", "Master Noon & Meem Sakinah rules, Sifaat, Madd, and corrective recitation drills.", "نون و میم ساکنہ کے قواعد، صفات اور مدود میں مہارت حاصل کریں۔", "إتقان أحكام النون والميم الساكنتين والصفات والمدود.", "tajweed", "intermediate", 6, 3, 55, JSON.stringify(["Makharij & Sifaat", "Noon & Meem Sakinah", "Madd divisions"]))).lastInsertRowid;
  const cArabic = (await insertCourse.run("IQR-401", "quranic-arabic-grammar", "Quranic Arabic & Nahw-Sarf", "قرآنی عربی گرامر (نحو و صرف)", "اللغة العربية القرآنية والنحو والصرف", "Understand high-frequency Quranic vocabulary, sentence structures, and verb patterns.", "قرآن کے کثیر الاستعمال الفاظ اور جملے کی ساخت سیکھیں۔", "فهم المفردات القرآنية وتراكيب الجمل الأساسية.", "arabic", "intermediate", 9, 3, 60, JSON.stringify(["500 core vocabulary", "Nominal & verbal sentences", "Verb conjugations"]))).lastInsertRowid;
  const cTafseer = (await insertCourse.run("IQR-501", "tafseer-islamic-studies", "Tafseer & Essential Islamic Studies", "تفسیر قرآن و بنیادی اسلامیات", "التفسير والدراسات الإسلامية الأساسية", "Authentic Tafseer, Seerah, daily Sunnah adab, and foundational Fiqh.", "مستند تفسیر، سیرت النبی ﷺ، مسنون آداب اور بنیادی فقہ۔", "التفسير الموثوق والسيرة النبوية والآداب وأساسيات الفقه.", "tafseer", "all_levels", 8, 2, 45, JSON.stringify(["Aqeedah foundations", "Juz Amma Tafseer", "Seerah & Fiqh"]))).lastInsertRowid;

  const insertClass = db.prepare(`INSERT INTO classes (course_id, teacher_id, name, schedule_days, schedule_time, timezone, meeting_link, room_label, max_students, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`);
  const clsHifzA = (await insertClass.run(cHifz, teacherTariqId, "Hifz Circle A (Morning Intensive)", "Mon–Fri", "07:00 AM", "GMT / PKT", "https://meet.iqraquran.edu/hifz-a", "Virtual Hall 1", 8)).lastInsertRowid;
  const clsTajweedB = (await insertClass.run(cTajweed, teacherTariqId, "Tajweed Mastery Evening Batch", "Mon, Wed, Fri", "05:30 PM", "GMT / PKT", "https://meet.iqraquran.edu/tajweed-b", "Virtual Hall 2", 12)).lastInsertRowid;
  const clsNazraSisters = (await insertClass.run(cNazra, teacherAyeshaId, "Nazra Sisters & Youth Circle", "Mon–Fri", "04:00 PM", "UK / GMT", "https://meet.iqraquran.edu/nazra-youth", "Virtual Hall 3", 10)).lastInsertRowid;
  const clsQaidaKids = (await insertClass.run(cQaida, teacherAyeshaId, "Noorani Qaida Starters", "Mon–Fri", "06:00 PM", "EST / PKT", "https://meet.iqraquran.edu/qaida-kids", "Virtual Hall 4", 10)).lastInsertRowid;
  const clsArabic = (await insertClass.run(cArabic, teacherBilalId, "Quranic Arabic Level 1", "Tue, Thu, Sat", "07:00 PM", "GST / PKT", "https://meet.iqraquran.edu/arabic-1", "Virtual Hall 5", 15)).lastInsertRowid;
  const clsTafseer = (await insertClass.run(cTafseer, teacherBilalId, "Weekend Tafseer & Seerah", "Sat, Sun", "11:00 AM", "PKT", "https://meet.iqraquran.edu/tafseer-wk", "Auditorium Live", 25)).lastInsertRowid;

  const insertEnroll = db.prepare("INSERT INTO enrollments (student_id, class_id, course_id, enrolled_at, status) VALUES (?, ?, ?, ?, 'active')");
  await insertEnroll.run(studentZaidId, clsHifzA, cHifz, daysAgo(120));
  await insertEnroll.run(studentZaidId, clsArabic, cArabic, daysAgo(60));
  await insertEnroll.run(studentFatimaId, clsNazraSisters, cNazra, daysAgo(90));
  await insertEnroll.run(studentFatimaId, clsTajweedB, cTajweed, daysAgo(45));
  await insertEnroll.run(studentOmarId, clsQaidaKids, cQaida, daysAgo(50));
  await insertEnroll.run(studentOmarId, clsTafseer, cTafseer, daysAgo(30));
  await insertEnroll.run(studentMaryamId, clsHifzA, cHifz, daysAgo(110));
  await insertEnroll.run(studentMaryamId, clsTafseer, cTafseer, daysAgo(40));

  await db.prepare("INSERT INTO quran_progress (student_id, class_id, teacher_id, record_date, lesson_type, surah_name, juz_number, ayah_from, ayah_to, lines_or_pages, quality, remarks) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(studentZaidId, clsHifzA, teacherTariqId, daysAgo(1), "sabaq", "Surah Al-Mulk", 29, 15, 24, "12 lines", "excellent", "Fluent memorization with crisp Ghunnah and Madd.");
  await db.prepare("INSERT INTO attendance (class_id, student_id, date, status, remarks, marked_by) VALUES (?, ?, ?, ?, ?, ?)").run(clsHifzA, studentZaidId, daysAgo(1), "present", null, teacherTariqId);
  await db.prepare("INSERT INTO attendance (class_id, student_id, date, status, remarks, marked_by) VALUES (?, ?, ?, ?, ?, ?)").run(clsNazraSisters, studentFatimaId, daysAgo(1), "present", null, teacherAyeshaId);
  await db.prepare("INSERT INTO attendance (class_id, student_id, date, status, remarks, marked_by) VALUES (?, ?, ?, ?, ?, ?)").run(clsQaidaKids, studentOmarId, daysAgo(1), "present", null, teacherAyeshaId);

  const a1 = (await db.prepare("INSERT INTO assignments (class_id, teacher_id, title, description, due_date, max_marks) VALUES (?, ?, ?, ?, ?, ?)").run(clsHifzA, teacherTariqId, "Surah Al-Mulk Reflection", "Summarize Ayahs 1–14 themes.", daysFromNow(4), 50)).lastInsertRowid;
  await db.prepare("INSERT INTO submissions (assignment_id, student_id, content, submitted_at, marks, feedback, status, graded_by, graded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(a1, studentZaidId, "Completed summary and revised Manzil twice.", daysAgo(1) + " 18:00:00", 47, "Excellent effort!", "graded", teacherTariqId, daysAgo(0) + " 09:00:00");

  const inv1 = (await db.prepare("INSERT INTO invoices (invoice_number, student_id, course_id, billing_month, amount, discount, total_amount, paid_amount, due_date, status, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run("INV-2026-1001", studentZaidId, cHifz, currentMonth(0), 75, 0, 75, 75, daysFromNow(5), "paid", "Monthly Hifz tuition", accountantId)).lastInsertRowid;
  await db.prepare("INSERT INTO payments (receipt_number, invoice_id, student_id, amount, payment_method, reference_no, payment_date, recorded_by, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run("RCP-2026-5001", inv1, studentZaidId, 75, "bank_transfer", "UK-BARC-8812", daysAgo(2), accountantId, "Cleared");

  await db.prepare("INSERT INTO announcements (title_en, title_ur, title_ar, body_en, body_ur, body_ar, audience, is_pinned, created_by) VALUES (?, ?, ?, ?, ?, ?, 'all', 1, ?)").run(
    "Admissions Open for Spring–Summer Term 2026–2027",
    "سپرنگ سمر سیشن 2026–2027 کے لیے داخلے کھل چکے ہیں",
    "فتح باب التسجيل للفصل الدراسي ربيع–صيف 2026–2027",
    "Enrollment is open across Qaida, Nazra, Hifz, Tajweed, Arabic, and Tafseer tracks.",
    "نورانی قاعدہ، ناظرہ، حفظ، تجوید، عربی اور تفسیر کے تمام کورسز میں داخلے جاری ہیں۔",
    "باب التسجيل مفتوح الآن لجميع البرامج.",
    adminId
  );

  await db.prepare("INSERT INTO certificates (certificate_no, student_id, course_id, title, issue_date, grade, issued_by) VALUES (?, ?, ?, ?, ?, ?, ?)").run("CERT-IQR-2026-011", studentZaidId, cNazra, "Nazra Quran Completion Certificate", daysAgo(90), "Distinction (A+)", superAdminId);
  await db.prepare("INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, 'SYSTEM_INITIALIZED', 'system', '1', 'Centralized libSQL database initialized.')").run(superAdminId, superAdminEmail, "super_admin");
}
