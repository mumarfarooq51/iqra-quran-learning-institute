import type { DatabaseSync } from "node:sqlite";
import { hashPassword } from "../lib/password";
import { getInitials } from "../lib/utils";

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function daysFromNow(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function currentMonth(offset = 0): string {
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  return d.toISOString().slice(0, 7);
}

export function seedDatabase(db: DatabaseSync): void {
  const existing = db.prepare("SELECT COUNT(*) as cnt FROM users").get() as { cnt: number };
  if (existing.cnt > 0) return;

  // Settings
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
    ["currency", "USD"],
    ["currency_symbol", "$"],
    ["admissions_open", "true"],
    ["timezone", "PKT (UTC+5)"],
    ["founded_year", "2016"],
  ];
  for (const [k, v] of settingsData) insertSetting.run(k, v);

  // Default password for seeded evaluation accounts (Super Admin supports owner env vars)
  const demoPassHash = hashPassword(process.env.SEED_DEMO_PASSWORD || "Password@123");
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || "superadmin@iqraquran.edu";
  const superAdminPassHash = process.env.SUPER_ADMIN_PASSWORD
    ? hashPassword(process.env.SUPER_ADMIN_PASSWORD)
    : demoPassHash;

  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, full_name, role, phone, gender, country, preferred_lang, is_active, avatar_initials, bio, specialization)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `);

  const addUser = (
    email: string,
    name: string,
    role: string,
    phone: string,
    gender: string,
    country: string,
    lang: string,
    bio: string | null = null,
    specialization: string | null = null
  ): number => {
    const res = insertUser.run(
      email,
      demoPassHash,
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
    return Number(res.lastInsertRowid);
  };

  // Users across all 6 roles
  const superAdminRes = insertUser.run(
    superAdminEmail,
    superAdminPassHash,
    "Dr. Mahmood Al-Qasimi",
    "super_admin",
    "+92 300 100 0001",
    "Male",
    "Pakistan",
    "en",
    "MA",
    "Founder & Dean of Iqra Quran Learning Institute with 18+ years in Islamic academic leadership.",
    "Executive Leadership & Curriculum Oversight"
  );
  const superAdminId = Number(superAdminRes.lastInsertRowid);

  const adminId = addUser(
    "admin@iqraquran.edu",
    "Hafiz Salman Rasheed",
    "admin",
    "+92 300 100 0002",
    "Male",
    "Pakistan",
    "en",
    "Academic Director overseeing admissions, class scheduling, and faculty coordination.",
    "Academic Administration"
  );

  const accountantId = addUser(
    "accountant@iqraquran.edu",
    "Imran Siddiqui",
    "accountant",
    "+92 300 100 0003",
    "Male",
    "Pakistan",
    "en",
    "Certified financial administrator managing tuition billing, scholarships, and institutional accounts.",
    "Finance & Billing"
  );

  const teacherTariqId = addUser(
    "ustadh.tariq@iqraquran.edu",
    "Qari Tariq Mehmood",
    "teacher",
    "+92 301 555 0101",
    "Male",
    "Pakistan",
    "ur",
    "Ijazah-certified Qari in Hafs 'an 'Asim with 12 years of experience guiding Hifz and Tajweed students across the UK, USA, and Gulf.",
    "Hifz-ul-Quran & Applied Tajweed"
  );

  const teacherAyeshaId = addUser(
    "ustadha.ayesha@iqraquran.edu",
    "Ustadha Ayesha Noor",
    "teacher",
    "+92 302 555 0102",
    "Female",
    "United Kingdom",
    "en",
    "Specialist in Noorani Qaida, foundational Nazra, and nurturing young learners with interactive recitation methods.",
    "Noorani Qaida & Nazra for Sisters & Kids"
  );

  const teacherBilalId = addUser(
    "ustadh.bilal@iqraquran.edu",
    "Ustadh Bilal Al-Haddad",
    "teacher",
    "+971 50 555 0103",
    "Male",
    "UAE",
    "ar",
    "Graduate of Al-Azhar University specializing in Quranic Arabic grammar, Tafseer, and classical Islamic studies.",
    "Quranic Arabic & Tafseer"
  );

  const parentAhmedId = addUser(
    "parent.ahmed@iqraquran.edu",
    "Ahmed Raza Khan",
    "parent",
    "+44 7700 900112",
    "Male",
    "United Kingdom",
    "en"
  );

  const parentFarooqId = addUser(
    "parent.farooq@iqraquran.edu",
    "Farooq Al-Mansoor",
    "parent",
    "+1 312 555 0194",
    "Male",
    "United States",
    "ur"
  );

  const studentZaidId = addUser(
    "zaid.ahmed@iqraquran.edu",
    "Zaid Ahmed Khan",
    "student",
    "+44 7700 900112",
    "Male",
    "United Kingdom",
    "en"
  );

  const studentFatimaId = addUser(
    "fatima.zahra@iqraquran.edu",
    "Fatima Zahra Khan",
    "student",
    "+44 7700 900112",
    "Female",
    "United Kingdom",
    "en"
  );

  const studentOmarId = addUser(
    "omar.farooq@iqraquran.edu",
    "Omar Farooq",
    "student",
    "+1 312 555 0194",
    "Male",
    "United States",
    "ur"
  );

  const studentMaryamId = addUser(
    "maryam.siddiqui@iqraquran.edu",
    "Maryam Siddiqui",
    "student",
    "+971 55 442 0188",
    "Female",
    "UAE",
    "ar"
  );

  // Parent-student links
  const linkPS = db.prepare("INSERT INTO parent_student (parent_id, student_id, relationship) VALUES (?, ?, ?)");
  linkPS.run(parentAhmedId, studentZaidId, "Father");
  linkPS.run(parentAhmedId, studentFatimaId, "Father");
  linkPS.run(parentFarooqId, studentOmarId, "Father");

  // Courses
  const insertCourse = db.prepare(`
    INSERT INTO courses (code, slug, title_en, title_ur, title_ar, description_en, description_ur, description_ar, category, level, duration_months, sessions_per_week, monthly_fee, syllabus_json, is_featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const addCourse = (
    code: string,
    slug: string,
    tEn: string,
    tUr: string,
    tAr: string,
    dEn: string,
    dUr: string,
    dAr: string,
    category: string,
    level: string,
    duration: number,
    sessions: number,
    fee: number,
    syllabus: string[],
    featured: number
  ): number => {
    const res = insertCourse.run(
      code,
      slug,
      tEn,
      tUr,
      tAr,
      dEn,
      dUr,
      dAr,
      category,
      level,
      duration,
      sessions,
      fee,
      JSON.stringify(syllabus),
      featured
    );
    return Number(res.lastInsertRowid);
  };

  const cQaida = addCourse(
    "IQR-101",
    "noorani-qaida",
    "Noorani Qaida Foundation",
    "نورانی قاعدہ فاؤنڈیشن",
    "القاعدة النورانية التأسيسية",
    "Build a rock-solid foundation in Arabic alphabet recognition, Makharij (articulation points), vowel signs, and word joining before starting the Holy Quran.",
    "قرآن کریم شروع کرنے سے قبل حروف تہجی کی پہچان، مخارج، حرکات اور الفاظ ملانے کی مضبوط بنیاد قائم کریں۔",
    "بناء أساس متين في التعرف على الحروف الهجائية ومخارجها والحركات ووصل الكلمات قبل البدء بتلاوة القرآن الكريم.",
    "qaida",
    "beginner",
    4,
    5,
    40,
    [
      "Individual Arabic letters & Makharij basics",
      "Compound letter shapes & joining rules",
      "Harakat (Fatha, Kasra, Damma) & Tanween",
      "Sukoon, Jazm, Tashdeed & Madd rules",
      "Short Surah practice & graduation test",
    ],
    1
  );

  const cNazra = addCourse(
    "IQR-201",
    "nazra-quran-reading",
    "Nazra Quran Reading with Fluency",
    "ناظرہ قرآن روانگی کے ساتھ",
    "تلاوة القرآن نظراً بطلاقة",
    "Structured daily Quran reading from cover to cover with proper pronunciation, halting signs (Waqf), and practical fluency supervised by certified Qaris.",
    "مستند قراء کی نگرانی میں درست تلفظ، رموز اوقاف اور روانی کے ساتھ مکمل قرآن پاک کی روزانہ تلاوت۔",
    "تلاوة منتظمة للقرآن الكريم كاملاً مع إتقان النطق وعلامات الوقف والطلاقة بإشراف معلمين مجازين.",
    "nazra",
    "beginner",
    12,
    5,
    50,
    [
      "Juz Amma fluent recitation review",
      "Practical application of Waqf & Ibtida signs",
      "Guided reading from Juz 1 through Juz 15",
      "Guided reading from Juz 16 through Juz 30",
      "Final Nazra fluency assessment & certificate",
    ],
    1
  );

  const cHifz = addCourse(
    "IQR-301",
    "hifz-ul-quran",
    "Hifz-ul-Quran Memorization Program",
    "حفظ القرآن الکریم پروگرام",
    "برنامج تحفيظ القرآن الكريم",
    "Our flagship three-tier Sabaq, Sabqi, and Manzil memorization track with daily revision logs, monthly assessments, and parent progress visibility.",
    "ہمارا نمایاں سبق، سبقی اور منزل نظام جس میں روزانہ مراجعہ لاگ، ماہانہ جائزے اور والدین کے لیے مکمل نگرانی شامل ہے۔",
    "برنامجنا المميز بثلاث مستويات: السبَق، السَّبقي، والمنزل مع سجل مراجعة يومي وتقييمات شهرية ومتابعة ولي الأمر.",
    "hifz",
    "intermediate",
    36,
    5,
    75,
    [
      "Memorization methodology & daily Sabaq targets",
      "Rolling 7-day Sabqi retention cycle",
      "Structured Manzil long-term revision schedule",
      "Quarterly Juz milestone examinations",
      "Khatm-ul-Quran mock exams & Ijazah prep",
    ],
    1
  );

  const cTajweed = addCourse(
    "IQR-205",
    "applied-tajweed-mastery",
    "Applied Tajweed & Makharij Mastery",
    "تجوید و مخارج مہارت کورس",
    "إتقان التجويد التطبيقي والمخارج",
    "Master the classical science of Tajweed including Noon & Meem Sakinah rules, Sifaat, Madd categories, and live corrective recitation drills.",
    "نون و میم ساکنہ کے قواعد، صفات الحروف، مدود اور عملی مشق کے ساتھ علم تجوید میں کامل مہارت حاصل کریں۔",
    "إتقان أحكام النون والميم الساكنتين، صفات الحروف، أنواع المدود، والتطبيق العملي المباشر للتلاوة الصحيحة.",
    "tajweed",
    "intermediate",
    6,
    3,
    55,
    [
      "Detailed Makharij al-Huruf & Sifaat",
      "Noon Sakinah, Tanween & Meem Sakinah rules",
      "Tafkheem, Tarqeeq & Ra rules",
      "Complete Madd divisions & durations",
      "Oral recitation exam on selected Surahs",
    ],
    1
  );

  const cArabic = addCourse(
    "IQR-401",
    "quranic-arabic-grammar",
    "Quranic Arabic & Nahw-Sarf",
    "قرآنی عربی گرامر (نحو و صرف)",
    "اللغة العربية القرآنية والنحو والصرف",
    "Understand the language of revelation directly by mastering high-frequency Quranic vocabulary, sentence structures, and core verb conjugations.",
    "قرآن کے کثیر الاستعمال الفاظ، جملے کی ساخت اور بنیادی افعال سیکھ کر کلام الٰہی کو براہ راست سمجھیں۔",
    "فهم لغة الوحي مباشرة عبر إتقان المفردات القرآنية الأكثر تكراراً وتراكيب الجمل وتصريف الأفعال الأساسية.",
    "arabic",
    "intermediate",
    9,
    3,
    60,
    [
      "Core 500 high-frequency Quranic vocabulary",
      "Ism, Fi'l, Harf & nominal sentence analysis",
      "Past, present & imperative verb patterns",
      "Attached pronouns & possessive structures",
      "Direct linguistic study of Juz Amma",
    ],
    1
  );

  const cTafseer = addCourse(
    "IQR-501",
    "tafseer-islamic-studies",
    "Tafseer & Essential Islamic Studies",
    "تفسیر قرآن و بنیادی اسلامیات",
    "التفسير والدراسات الإسلامية الأساسية",
    "Connect recitation to action through authentic Tafseer, Seerah of the Prophet (SAW), daily Sunnah adab, Fiqh essentials, and character building.",
    "مستند تفسیر، سیرت النبی ﷺ، مسنون آداب، بنیادی فقہ اور کردار سازی کے ذریعے تلاوت کو عمل سے جوڑیں۔",
    "ربط التلاوة بالعمل من خلال التفسير الموثوق، السيرة النبوية، الآداب اليومية، أساسيات الفقه وبناء الشخصية.",
    "tafseer",
    "all_levels",
    8,
    2,
    45,
    [
      "Foundations of Aqeedah & Pillars of Islam",
      "Tafseer of Surah Al-Fatiha & Juz Amma",
      "Lessons from Seerah & Stories of the Prophets",
      "Practical Fiqh of Salah, Sawm & Taharah",
      "Daily Adhkar & prophetic character (Akhlaq)",
    ],
    1
  );

  // Classes / Batches
  const insertClass = db.prepare(`
    INSERT INTO classes (course_id, teacher_id, name, schedule_days, schedule_time, timezone, meeting_link, room_label, max_students, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `);

  const clsHifzA = Number(
    insertClass.run(
      cHifz,
      teacherTariqId,
      "Hifz Circle A (Morning Intensive)",
      "Mon–Fri",
      "07:00 AM",
      "GMT / PKT",
      "https://meet.iqraquran.edu/hifz-a",
      "Virtual Hall 1",
      8
    ).lastInsertRowid
  );

  const clsTajweedB = Number(
    insertClass.run(
      cTajweed,
      teacherTariqId,
      "Tajweed Mastery Evening Batch",
      "Mon, Wed, Fri",
      "05:30 PM",
      "GMT / PKT",
      "https://meet.iqraquran.edu/tajweed-b",
      "Virtual Hall 2",
      12
    ).lastInsertRowid
  );

  const clsNazraSisters = Number(
    insertClass.run(
      cNazra,
      teacherAyeshaId,
      "Nazra Sisters & Youth Circle",
      "Mon–Fri",
      "04:00 PM",
      "UK / GMT",
      "https://meet.iqraquran.edu/nazra-youth",
      "Virtual Hall 3",
      10
    ).lastInsertRowid
  );

  const clsQaidaKids = Number(
    insertClass.run(
      cQaida,
      teacherAyeshaId,
      "Noorani Qaida Starters",
      "Mon–Fri",
      "06:00 PM",
      "EST / PKT",
      "https://meet.iqraquran.edu/qaida-kids",
      "Virtual Hall 4",
      10
    ).lastInsertRowid
  );

  const clsArabic = Number(
    insertClass.run(
      cArabic,
      teacherBilalId,
      "Quranic Arabic Level 1",
      "Tue, Thu, Sat",
      "07:00 PM",
      "GST / PKT",
      "https://meet.iqraquran.edu/arabic-1",
      "Virtual Hall 5",
      15
    ).lastInsertRowid
  );

  const clsTafseer = Number(
    insertClass.run(
      cTafseer,
      teacherBilalId,
      "Weekend Tafseer & Seerah",
      "Sat, Sun",
      "11:00 AM",
      "PKT",
      "https://meet.iqraquran.edu/tafseer-wk",
      "Auditorium Live",
      25
    ).lastInsertRowid
  );

  // Enrollments
  const insertEnroll = db.prepare(`
    INSERT INTO enrollments (student_id, class_id, course_id, enrolled_at, status)
    VALUES (?, ?, ?, ?, 'active')
  `);
  insertEnroll.run(studentZaidId, clsHifzA, cHifz, daysAgo(120));
  insertEnroll.run(studentZaidId, clsArabic, cArabic, daysAgo(60));
  insertEnroll.run(studentFatimaId, clsNazraSisters, cNazra, daysAgo(90));
  insertEnroll.run(studentFatimaId, clsTajweedB, cTajweed, daysAgo(45));
  insertEnroll.run(studentOmarId, clsQaidaKids, cQaida, daysAgo(50));
  insertEnroll.run(studentOmarId, clsTafseer, cTafseer, daysAgo(30));
  insertEnroll.run(studentMaryamId, clsHifzA, cHifz, daysAgo(110));
  insertEnroll.run(studentMaryamId, clsTafseer, cTafseer, daysAgo(40));

  // Attendance history (last 10 class days)
  const insertAtt = db.prepare(`
    INSERT INTO attendance (class_id, student_id, date, status, remarks, marked_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const attStatuses = ["present", "present", "present", "present", "late", "present", "present", "excused", "present", "present"];
  for (let i = 0; i < 10; i++) {
    const dt = daysAgo(i + 1);
    insertAtt.run(clsHifzA, studentZaidId, dt, attStatuses[i], i === 4 ? "Joined 6 minutes late" : null, teacherTariqId);
    insertAtt.run(clsHifzA, studentMaryamId, dt, i === 7 ? "present" : attStatuses[(i + 1) % 10], null, teacherTariqId);
    insertAtt.run(clsNazraSisters, studentFatimaId, dt, i === 2 ? "excused" : "present", i === 2 ? "Parent informed beforehand" : null, teacherAyeshaId);
    insertAtt.run(clsQaidaKids, studentOmarId, dt, i === 5 ? "absent" : "present", i === 5 ? "Family travel" : null, teacherAyeshaId);
  }

  // Quran Progress (Sabaq / Sabqi / Manzil)
  const insertProg = db.prepare(`
    INSERT INTO quran_progress (student_id, class_id, teacher_id, record_date, lesson_type, surah_name, juz_number, ayah_from, ayah_to, lines_or_pages, quality, remarks)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProg.run(studentZaidId, clsHifzA, teacherTariqId, daysAgo(1), "sabaq", "Surah Al-Mulk", 29, 15, 24, "12 lines", "excellent", "Fluent memorization with crisp Ghunnah and Madd.");
  insertProg.run(studentZaidId, clsHifzA, teacherTariqId, daysAgo(1), "sabqi", "Surah Al-Mulk", 29, 1, 14, "1 page", "good", "Minor hesitation at ayah 11; revise once before Fajr.");
  insertProg.run(studentZaidId, clsHifzA, teacherTariqId, daysAgo(2), "manzil", "Surah Al-Waqi'ah", 27, 1, 96, "3.5 pages", "excellent", "Strong retention across full Surah.");
  insertProg.run(studentZaidId, clsHifzA, teacherTariqId, daysAgo(3), "sabaq", "Surah Al-Mulk", 29, 1, 14, "14 lines", "excellent", "MashaAllah, memorized effortlessly.");

  insertProg.run(studentMaryamId, clsHifzA, teacherTariqId, daysAgo(1), "sabaq", "Surah Yaseen", 22, 22, 35, "10 lines", "good", "Good flow. Watch elongation on Madd Lazim.");
  insertProg.run(studentMaryamId, clsHifzA, teacherTariqId, daysAgo(2), "manzil", "Surah Al-Kahf", 15, 1, 45, "5 pages", "excellent", "Solid command over opening pages.");
  insertProg.run(studentMaryamId, clsHifzA, teacherTariqId, daysAgo(4), "sabqi", "Surah Yaseen", 22, 1, 21, "1.5 pages", "needs_practice", "Review verse endings carefully.");

  insertProg.run(studentFatimaId, clsNazraSisters, teacherAyeshaId, daysAgo(1), "nazra", "Surah Al-Baqarah", 2, 177, 185, "1.5 pages", "excellent", "Smooth stopping points and clear letters.");
  insertProg.run(studentFatimaId, clsTajweedB, teacherTariqId, daysAgo(2), "tajweed", "Surah Al-Qadr", 30, 1, 5, "Full Surah", "good", "Practiced Tafkheem of Ra and Qalqalah.");

  insertProg.run(studentOmarId, clsQaidaKids, teacherAyeshaId, daysAgo(1), "qaida", "Lesson 11: Jazm / Sukoon", null, null, null, "Lines 1–16", "good", "Great enthusiasm! Keep distinguishing Ha (ح) and Ha (ه).");
  insertProg.run(studentOmarId, clsQaidaKids, teacherAyeshaId, daysAgo(3), "qaida", "Lesson 10: Tanween", null, null, null, "Full Page", "excellent", "Passed lesson check with zero major errors.");

  // Assignments & Submissions
  const insertAssign = db.prepare(`
    INSERT INTO assignments (class_id, teacher_id, title, description, due_date, max_marks)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const a1 = Number(
    insertAssign.run(
      clsHifzA,
      teacherTariqId,
      "Surah Al-Mulk Written Reflection & Ayah Order",
      "Write down the sequence of themes in Ayahs 1–14 of Surah Al-Mulk and record your Manzil review checklist.",
      daysFromNow(4),
      50
    ).lastInsertRowid
  );
  const a2 = Number(
    insertAssign.run(
      clsTajweedB,
      teacherTariqId,
      "Identify 10 Noon Sakinah Rules in Surah Al-Ghashiyah",
      "List ten examples of Izhar, Idgham, Iqlab, or Ikhfa from Surah Al-Ghashiyah with Ayah numbers and explanation.",
      daysFromNow(2),
      40
    ).lastInsertRowid
  );
  const a3 = Number(
    insertAssign.run(
      clsArabic,
      teacherBilalId,
      "Conjugate 5 Past-Tense Quranic Verbs",
      "Conjugate verbs (كَتَبَ، نَصَرَ، خَلَقَ، فَتَحَ، سَمِعَ) across all 14 pronouns and translate one Ayah for each.",
      daysFromNow(6),
      100
    ).lastInsertRowid
  );
  const a4 = Number(
    insertAssign.run(
      clsQaidaKids,
      teacherAyeshaId,
      "Practice Joining Sukoon Letters (Worksheet 4)",
      "Read page 19 aloud three times with a parent and submit your parent's confirmation note.",
      daysAgo(1),
      20
    ).lastInsertRowid
  );

  const insertSub = db.prepare(`
    INSERT INTO submissions (assignment_id, student_id, content, submitted_at, marks, feedback, status, graded_by, graded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertSub.run(
    a1,
    studentZaidId,
    "Completed written summary of Ayahs 1–14 focusing on perfection of creation, seven heavens, and gratitude. Reviewed Manzil twice with father.",
    daysAgo(1) + " 18:20:00",
    47,
    "Excellent reflection and consistent Manzil effort, Zaid! MashaAllah.",
    "graded",
    teacherTariqId,
    daysAgo(0) + " 09:00:00"
  );
  insertSub.run(
    a2,
    studentFatimaId,
    "1. Ayah 1: Hadithub - No rule. 2. Ayah 2: Wujoohun yawma'idhin (Idgham bighunnah). 3. Ayah 3: 'Aamilatun naasibah (Idgham bighunnah)...",
    daysAgo(1) + " 15:10:00",
    null,
    null,
    "submitted",
    null,
    null
  );
  insertSub.run(
    a4,
    studentOmarId,
    "Alhamdulillah Omar practiced page 19 aloud three times after Maghrib and completed all Sukoon joins smoothly. — Father",
    daysAgo(2) + " 20:00:00",
    19,
    "Wonderful practice with Baba! Ready for Lesson 12 next session.",
    "graded",
    teacherAyeshaId,
    daysAgo(1) + " 10:15:00"
  );

  // Invoices & Payments
  const insertInv = db.prepare(`
    INSERT INTO invoices (invoice_number, student_id, course_id, billing_month, amount, discount, total_amount, paid_amount, due_date, status, notes, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertPay = db.prepare(`
    INSERT INTO payments (receipt_number, invoice_id, student_id, amount, payment_method, reference_no, payment_date, recorded_by, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const inv1 = Number(
    insertInv.run("INV-2026-1001", studentZaidId, cHifz, currentMonth(-1), 75, 0, 75, 75, daysAgo(20), "paid", "Monthly Hifz tuition", accountantId).lastInsertRowid
  );
  insertPay.run("RCP-2026-5001", inv1, studentZaidId, 75, "bank_transfer", "UK-BARC-8812", daysAgo(24), accountantId, "Received via bank transfer");

  const inv2 = Number(
    insertInv.run("INV-2026-1002", studentFatimaId, cNazra, currentMonth(-1), 50, 5, 45, 45, daysAgo(20), "paid", "Sibling discount applied ($5)", accountantId).lastInsertRowid
  );
  insertPay.run("RCP-2026-5002", inv2, studentFatimaId, 45, "card", "STRP-4410", daysAgo(22), accountantId, "Paid online by parent");

  const inv3 = Number(
    insertInv.run("INV-2026-1003", studentMaryamId, cHifz, currentMonth(-1), 75, 0, 75, 75, daysAgo(20), "paid", "Monthly Hifz tuition", accountantId).lastInsertRowid
  );
  insertPay.run("RCP-2026-5003", inv3, studentMaryamId, 75, "online", "UAE-PAY-3029", daysAgo(21), accountantId, "Cleared on time");

  const inv4 = Number(
    insertInv.run("INV-2026-1004", studentZaidId, cHifz, currentMonth(0), 75, 0, 75, 40, daysFromNow(5), "partial", "Current month tuition — partial deposit received", accountantId).lastInsertRowid
  );
  insertPay.run("RCP-2026-5004", inv4, studentZaidId, 40, "bank_transfer", "UK-BARC-9104", daysAgo(3), accountantId, "First installment");

  insertInv.run("INV-2026-1005", studentFatimaId, cTajweed, currentMonth(0), 55, 5, 50, 0, daysFromNow(8), "pending", "Sibling discount applied", accountantId);
  insertInv.run("INV-2026-1006", studentOmarId, cQaida, currentMonth(0), 40, 0, 40, 0, daysAgo(4), "overdue", "Reminder sent to guardian", accountantId);
  const inv7 = Number(
    insertInv.run("INV-2026-1007", studentMaryamId, cHifz, currentMonth(0), 75, 0, 75, 75, daysFromNow(10), "paid", "Current month Hifz tuition", accountantId).lastInsertRowid
  );
  insertPay.run("RCP-2026-5005", inv7, studentMaryamId, 75, "online", "UAE-PAY-3401", daysAgo(2), accountantId, "Paid ahead of due date");

  // Expenses
  const insertExp = db.prepare(`
    INSERT INTO expenses (category, title, amount, expense_date, paid_to, notes, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertExp.run("salary", "Monthly Faculty Stipend — Hifz Dept", 1200, daysAgo(15), "Teaching Staff", "Payroll batch A", accountantId);
  insertExp.run("hosting", "Cloud LMS Server & Domain Renewal", 95, daysAgo(10), "Cloud Infrastructure Provider", "Monthly production hosting", accountantId);
  insertExp.run("software", "Virtual Classroom Video Licensing", 65, daysAgo(7), "MeetPro Enterprise", "Dedicated HD halls", accountantId);
  insertExp.run("marketing", "Community Ramadan Outreach Campaign", 140, daysAgo(5), "Digital Media", "Global awareness", accountantId);

  // Admissions (pending applications from website)
  const insertAdm = db.prepare(`
    INSERT INTO admissions (application_no, student_name, age, gender, parent_name, email, phone, country, course_id, preferred_time, preferred_lang, prior_knowledge, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertAdm.run("ADM-2026-041", "Yusuf Ibrahim", 9, "Male", "Ibrahim Hassan", "ibrahim.hassan@example.com", "+44 7700 900412", "United Kingdom", cQaida, "Evening (UK)", "en", "Knows Arabic alphabet names", "Looking for 1-to-1 friendly teacher", "pending");
  insertAdm.run("ADM-2026-042", "Amina Tariq", 13, "Female", "Tariq Qureshi", "tariq.q@example.com", "+1 647 555 0183", "Canada", cTajweed, "Weekend Morning", "ur", "Completed Nazra once", "Prefers female teacher", "pending");
  insertAdm.run("ADM-2026-043", "Hamza Al-Rashid", 15, "Male", "Rashid Al-Rashid", "rashid@example.com", "+966 50 555 0219", "Saudi Arabia", cHifz, "After Fajr", "ar", "Memorized 5 Juz already", "Seeking structured Manzil program", "approved");

  // Announcements
  const insertAnn = db.prepare(`
    INSERT INTO announcements (title_en, title_ur, title_ar, body_en, body_ur, body_ar, audience, is_pinned, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertAnn.run(
    "Admissions Open for Spring–Summer Term 2026–2027",
    "سپرنگ سمر سیشن 2026–2027 کے لیے داخلے کھل چکے ہیں",
    "فتح باب التسجيل للفصل الدراسي ربيع–صيف 2026–2027",
    "Enrollment is now open across Noorani Qaida, Nazra, Hifz-ul-Quran, Applied Tajweed, Quranic Arabic, and Tafseer tracks with flexible global time slots.",
    "نورانی قاعدہ، ناظرہ، حفظ القرآن، تجوید، قرآنی عربی اور تفسیر کے تمام کورسز میں عالمی اوقات کار کے ساتھ داخلے جاری ہیں۔",
    "باب التسجيل مفتوح الآن لجميع البرامج: القاعدة النورانية، التلاوة، تحفيظ القرآن، التجويد التطبيقي، اللغة العربية القرآنية والتفسير.",
    "all",
    1,
    adminId
  );
  insertAnn.run(
    "Quarterly Juz & Tajweed Oral Assessment",
    "سہ ماہی پارہ اور تجوید زبانی جائزہ",
    "التقييم الشفوي الفصلي للأجزاء والتجويد",
    "Teachers will conduct individual oral evaluations during the final week of the month. Parents will receive detailed scorecards inside the Parent Portal.",
    "مہینے کے آخری ہفتے میں اساتذہ انفرادی زبانی جائزہ لیں گے۔ والدین کو پیرنٹ پورٹل میں تفصیلی رپورٹ فراہم کی جائے گی۔",
    "سيجري المعلمون التقييمات الشفوية الفردية في الأسبوع الأخير من الشهر، وستصل التقارير المفصلة عبر بوابة ولي الأمر.",
    "students",
    0,
    adminId
  );

  // Certificates
  const insertCert = db.prepare(`
    INSERT INTO certificates (certificate_no, student_id, course_id, title, issue_date, grade, issued_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertCert.run("CERT-IQR-2026-011", studentZaidId, cNazra, "Nazra Quran Completion Certificate", daysAgo(130), "Distinction (A+)", superAdminId);
  insertCert.run("CERT-IQR-2026-019", studentFatimaId, cQaida, "Noorani Qaida Excellence Award", daysAgo(95), "Excellent (A)", superAdminId);

  // Inquiries
  const insertInq = db.prepare(`
    INSERT INTO inquiries (name, email, phone, subject, message, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertInq.run("Sana Malik", "sana.malik@example.com", "+44 7700 900321", "Sibling Discount Policy", "Assalamu Alaikum, do you offer sibling fee concessions for three children enrolling in Qaida and Nazra?", "new");
  insertInq.run("Abdul Rahman", "abdulrahman@example.com", "+1 415 555 0172", "One-on-One Trial Class", "Can we request a trial session for our 7-year-old son this Saturday morning?", "in_progress");

  // Messages
  const insertMsg = db.prepare(`
    INSERT INTO messages (sender_id, recipient_role, recipient_id, student_id, subject, body, is_read)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertMsg.run(
    parentAhmedId,
    "teacher",
    teacherTariqId,
    studentZaidId,
    "JazakAllah Khair for Zaid's Hifz progress",
    "Assalamu Alaikum Qari Sahab, Zaid has been excited about Surah Al-Mulk revision this week. Could we confirm his mock assessment date?",
    0
  );
  insertMsg.run(
    teacherTariqId,
    "parent",
    parentAhmedId,
    studentZaidId,
    "Re: Zaid's Hifz mock assessment",
    "Wa Alaikum Assalam, his oral evaluation is scheduled for next Thursday during regular Hifz Circle A time.",
    1
  );

  // Audit logs
  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertAudit.run(superAdminId, "superadmin@iqraquran.edu", "super_admin", "SYSTEM_INITIALIZED", "system", "1", "Centralized database initialized and seeded with institutional data.");
  insertAudit.run(adminId, "admin@iqraquran.edu", "admin", "ADMISSION_APPROVED", "admission", "ADM-2026-043", "Approved admission for Hamza Al-Rashid (Hifz-ul-Quran).");
  insertAudit.run(accountantId, "accountant@iqraquran.edu", "accountant", "PAYMENT_RECORDED", "payment", "RCP-2026-5005", "Recorded $75 payment for Maryam Siddiqui (INV-2026-1007).");
  insertAudit.run(teacherTariqId, "ustadh.tariq@iqraquran.edu", "teacher", "PROGRESS_LOGGED", "quran_progress", "1", "Logged Sabaq Surah Al-Mulk (15–24) for Zaid Ahmed Khan.");
}
