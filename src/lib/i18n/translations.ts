import type { Language } from "@/types";

export const TRANSLATIONS = {
  // Brand & Common
  brandName: {
    en: "IQRA QURAN LEARNING INSTITUTE",
    ur: "اقرا قرآن لرننگ انسٹیٹیوٹ",
    ar: "معهد إقرأ لتعليم القرآن",
  },
  brandShort: {
    en: "IQRA INSTITUTE",
    ur: "اقرا انسٹیٹیوٹ",
    ar: "معهد إقرأ",
  },
  bismillah: {
    en: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    ur: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    ar: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
  },
  navHome: { en: "Home", ur: "صفحہ اول", ar: "الرئيسية" },
  navCourses: { en: "Programs", ur: "کورسز", ar: "البرامج" },
  navAbout: { en: "About", ur: "ہمارے بارے میں", ar: "عن المعهد" },
  navFaculty: { en: "Faculty", ur: "اساتذہ", ar: "الهيئة التعليمية" },
  navAdmissions: { en: "Admissions", ur: "داخلہ", ar: "القبول والتسجيل" },
  navContact: { en: "Contact", ur: "رابطہ", ar: "اتصل بنا" },
  navLogin: { en: "Portal Login", ur: "پورٹل لاگ ان", ar: "دخول البوابة" },
  navDashboard: { en: "My Portal", ur: "میرا پورٹل", ar: "بوابتي" },
  logout: { en: "Sign Out", ur: "لاگ آؤٹ", ar: "تسجيل الخروج" },
  applyNow: { en: "Apply for Admission", ur: "داخلے کی درخواست دیں", ar: "تقدم للتسجيل" },
  exploreCourses: { en: "Explore Programs", ur: "پروگرامز دیکھیں", ar: "استكشف البرامج" },
  learnMore: { en: "Learn More", ur: "مزید جانیں", ar: "اعرف المزيد" },
  viewAll: { en: "View All", ur: "سب دیکھیں", ar: "عرض الكل" },
  save: { en: "Save Changes", ur: "تبدیلیاں محفوظ کریں", ar: "حفظ التغييرات" },
  cancel: { en: "Cancel", ur: "منسوخ کریں", ar: "إلغاء" },
  create: { en: "Create", ur: "بنائیں", ar: "إنشاء" },
  delete: { en: "Delete", ur: "حذف کریں", ar: "حذف" },
  edit: { en: "Edit", ur: "ترمیم", ar: "تعديل" },
  search: { en: "Search...", ur: "تلاش کریں...", ar: "بحث..." },
  actions: { en: "Actions", ur: "اقدامات", ar: "إجراءات" },
  status: { en: "Status", ur: "حیثیت", ar: "الحالة" },
  date: { en: "Date", ur: "تاریخ", ar: "التاريخ" },
  loading: { en: "Loading...", ur: "لوڈ ہو رہا ہے...", ar: "جاري التحميل..." },
  noData: { en: "No records found.", ur: "کوئی ریکارڈ نہیں ملا۔", ar: "لا توجد سجلات." },
  submit: { en: "Submit", ur: "جمع کروائیں", ar: "إرسال" },
  approve: { en: "Approve", ur: "منظور کریں", ar: "قبول" },
  reject: { en: "Reject", ur: "مسترد کریں", ar: "رفض" },
  print: { en: "Print Receipt", ur: "رسید پرنٹ کریں", ar: "طباعة الإيصال" },
  exportCsv: { en: "Export CSV", ur: "CSV ڈاؤن لوڈ", ar: "تصدير CSV" },
  close: { en: "Close", ur: "بند کریں", ar: "إغلاق" },
  backToWebsite: { en: "Public Website", ur: "ویب سائٹ دیکھیں", ar: "الموقع الرئيسي" },
  overview: { en: "Overview", ur: "خلاصہ", ar: "نظرة عامة" },
  perMonth: { en: "/ month", ur: "/ ماہانہ", ar: "/ شهرياً" },
  months: { en: "months", ur: "ماہ", ar: "أشهر" },
  sessionsPerWeek: { en: "sessions / week", ur: "کلاسیں / ہفتہ", ar: "حصص / أسبوع" },

  // Hero & Public
  heroBadge: {
    en: "Admissions Open • Live Web-Based Islamic LMS",
    ur: "داخلے جاری ہیں • مکمل ویب پر مبنی اسلامی ایل ایم ایس",
    ar: "التسجيل مفتوح • منصة تعليمية إسلامية متكاملة عبر الويب",
  },
  heroTitle: {
    en: "Read, Memorize & Live the Holy Quran with Certified Scholars",
    ur: "مستند اساتذہ کی نگرانی میں قرآن پاک پڑھیں، حفظ کریں اور سمجھیں",
    ar: "اقرأ واحفظ وتدبر القرآن الكريم مع معلمين مجازين",
  },
  heroSubtitle: {
    en: "A structured, web-based Quran and Islamic education academy connecting students, teachers, parents, and administrators in English, Urdu, and Arabic worldwide.",
    ur: "ایک منظم اور جدید ویب پر مبنی قرآنی و اسلامی تعلیمی نظام جو طلباء، اساتذہ، والدین اور انتظامیہ کو اردو، عربی اور انگریزی میں دنیا بھر میں جوڑتا ہے۔",
    ar: "أكاديمية قرآنية وإسلامية منظمة عبر الويب تجمع الطلاب والمعلمين وأولياء الأمور والإدارة باللغات العربية والأردية والإنجليزية.",
  },
  statStudents: { en: "Active Learners", ur: "فعال طلباء", ar: "الطلاب النشطون" },
  statTeachers: { en: "Certified Teachers", ur: "مستند اساتذہ", ar: "معلمون مجازون" },
  statCourses: { en: "Structured Programs", ur: "منظم کورسز", ar: "برامج معتمدة" },
  statSatisfaction: { en: "Parent Satisfaction", ur: "والدین کا اطمینان", ar: "رضا أولياء الأمور" },
  featuredPrograms: { en: "Our Sacred Curriculum", ur: "ہمارے تعلیمی پروگرامز", ar: "برامجنا التعليمية" },
  featuredProgramsSub: {
    en: "Tailored pathways from foundational Noorani Qaida to Hifz-ul-Quran, Applied Tajweed, Quranic Arabic, and Tafseer.",
    ur: "نورانی قاعدہ کی بنیاد سے لے کر حفظ القرآن، تجوید، قرآنی عربی اور تفسیر تک مکمل تعلیمی مراحل۔",
    ar: "مسارات متدرجة من القاعدة النورانية إلى تحفيظ القرآن والتجويد التطبيقي والعربية القرآنية والتفسير.",
  },
  whyChooseTitle: {
    en: "Six Connected Portals, One Sacred Mission",
    ur: "چھ مربوط پورٹلز، ایک مقدس مشن",
    ar: "ست بوابات متكاملة ورسالة سامية واحدة",
  },
  whyChooseSub: {
    en: "Every role operates through a dedicated, secure browser-based portal backed by one centralized institutional database.",
    ur: "ہر صارف کے لیے ایک محفوظ ویب پورٹل جو ایک مرکزی ادارہ جاتی ڈیٹا بیس سے منسلک ہے۔",
    ar: "يعمل كل مستخدم عبر بوابة ويب مخصصة وآمنة متصلة بقاعدة بيانات مركزية واحدة.",
  },
  methodologyTitle: {
    en: "Our Time-Tested Hifz & Recitation Method",
    ur: "ہمارا آزمودہ سبق، سبقی اور منزل نظام",
    ar: "منهجنا المعتمد في التحفيظ والتلاوة",
  },
  sabaqTitle: { en: "Sabaq (New Lesson)", ur: "سبق (نیا سبق)", ar: "السبَق (الدرس الجديد)" },
  sabaqDesc: {
    en: "Focused daily new verses recited with live correction of Makharij, Ghunnah, and Madd rules.",
    ur: "مخارج، غنہ اور مدود کی درستگی کے ساتھ روزانہ نیا سبق۔",
    ar: "آيات جديدة يومية مع تصحيح مباشر للمخارج والغنة والمدود.",
  },
  sabqiTitle: { en: "Sabqi (Recent Review)", ur: "سبقی (حالیہ مراجعہ)", ar: "السَّبقي (المراجعة القريبة)" },
  sabqiDesc: {
    en: "Rolling 7-day revision of recently memorized lessons to anchor short-term recall.",
    ur: "گزشتہ سات دنوں کے اسباق کی روزانہ دہرائی تاکہ یادداشت پختہ رہے۔",
    ar: "مراجعة يومية لدروس الأيام السبعة الأخيرة لترسيخ الحفظ القريب.",
  },
  manzilTitle: { en: "Manzil (Long-Term Retention)", ur: "منزل (طویل المدتی دہرائی)", ar: "المنزل (المراجعة التراكمية)" },
  manzilDesc: {
    en: "Systematic weekly rotation of all previously memorized Juz logged visibly for parents.",
    ur: "پہلے سے حفظ کردہ تمام پاروں کی ہفتہ وار ترتیب وار دہرائی جس کی رپورٹ والدین دیکھ سکتے ہیں۔",
    ar: "خطة أسبوعية منظمة لمراجعة جميع الأجزاء السابقة مع متابعة مباشرة لولي الأمر.",
  },
  meetFaculty: { en: "Meet Our Certified Faculty", ur: "ہمارے مستند اساتذہ سے ملیے", ar: "تعرف على هيئتنا التعليمية" },
  meetFacultySub: {
    en: "Dedicated Qaris, Huffaz, and Islamic scholars trained in compassionate, structured online pedagogy.",
    ur: "مخلص اور سند یافتہ قراء، حفاظ اور علمائے کرام جو بہترین آن لائن تدریسی انداز میں تعلیم دیتے ہیں۔",
    ar: "قراء وحفاظ وعلماء مجازون مدربون على أحدث أساليب التعليم الإلكتروني.",
  },
  announcementsTitle: { en: "Institute Announcements", ur: "ادارے کے اعلانات", ar: "إعلانات المعهد" },
  ctaBannerTitle: {
    en: "Begin Your Family's Quranic Journey Today",
    ur: "آج ہی اپنے خاندان کا قرآنی سفر شروع کریں",
    ar: "ابدأ رحلة عائلتك القرآنية اليوم",
  },
  ctaBannerSub: {
    en: "Submit an online admission form in minutes — our academic team will schedule a complimentary placement evaluation.",
    ur: "چند منٹوں میں آن لائن داخلہ فارم پُر کریں — ہماری اکیڈمک ٹیم مفت ابتدائی جائزہ کلاس ترتیب دے گی۔",
    ar: "قدّم طلب التسجيل عبر الإنترنت خلال دقائق وسيتواصل فريقنا الأكاديمي لتحديد جلسة تقييم مجانية.",
  },
  footerRights: {
    en: "All rights reserved.",
    ur: "جملہ حقوق محفوظ ہیں۔",
    ar: "جميع الحقوق محفوظة.",
  },

  // Login
  loginTitle: { en: "Sign In to Your Portal", ur: "اپنے پورٹل میں لاگ ان کریں", ar: "تسجيل الدخول إلى بوابتك" },
  loginSubtitle: {
    en: "Access Student, Teacher, Parent, Accountant, Admin, or Super Admin dashboards securely.",
    ur: "طالب علم، استاد، والدین، اکاؤنٹنٹ، ایڈمن یا سپر ایڈمن پورٹل تک محفوظ رسائی حاصل کریں۔",
    ar: "دخول آمن لبوابات الطالب والمعلم وولي الأمر والمحاسب والمدير والمدير العام.",
  },
  emailLabel: { en: "Email Address", ur: "ای میل ایڈریس", ar: "البريد الإلكتروني" },
  passwordLabel: { en: "Password", ur: "پاس ورڈ", ar: "كلمة المرور" },
  signInBtn: { en: "Sign In Securely", ur: "محفوظ لاگ ان", ar: "تسجيل الدخول الآمن" },
  demoAccountsTitle: {
    en: "Demo Portal Credentials (Password: Password@123)",
    ur: "ڈیمو اکاؤنٹس (پاس ورڈ: Password@123)",
    ar: "حسابات تجريبية (كلمة المرور: Password@123)",
  },

  // Portal Navigation
  navMyCourses: { en: "My Courses", ur: "میرے کورسز", ar: "دوراتي" },
  navQuranProgress: { en: "Quran Progress", ur: "قرآن پیش رفت", ar: "تقدم القرآن" },
  navAttendance: { en: "Attendance", ur: "حاضری", ar: "الحضور والغياب" },
  navAssignments: { en: "Assignments", ur: "اسائنمنٹس", ar: "الواجبات" },
  navSchedule: { en: "Schedule", ur: "ٹائم ٹیبل", ar: "الجدول الدراسي" },
  navFees: { en: "Fees & Invoices", ur: "فیس اور انوائسز", ar: "الرسوم والفواتير" },
  navCertificates: { en: "Certificates", ur: "اسناد", ar: "الشهادات" },
  navClasses: { en: "My Classes", ur: "میری کلاسز", ar: "فصولي" },
  navAdmissionsMgr: { en: "Admissions", ur: "داخلے", ar: "طلبات القبول" },
  navUsers: { en: "Users", ur: "صارفین", ar: "المستخدمون" },
  navCoursesMgr: { en: "Courses & Classes", ur: "کورسز و کلاسز", ar: "البرامج والفصول" },
  navAnnouncements: { en: "Announcements", ur: "اعلانات", ar: "الإعلانات" },
  navInquiries: { en: "Inquiries", ur: "پیغامات / استفسارات", ar: "الاستفسارات" },
  navPayments: { en: "Payments", ur: "ادائیگیاں", ar: "المدفوعات" },
  navExpenses: { en: "Expenses", ur: "اخراجات", ar: "المصروفات" },
  navReports: { en: "Financial Reports", ur: "مالی رپورٹس", ar: "التقارير المالية" },
  navSettings: { en: "Settings", ur: "ترتیبات", ar: "الإعدادات" },
  navAuditLogs: { en: "Audit Logs", ur: "آڈٹ لاگز", ar: "سجل التدقيق" },
  navBackup: { en: "System Backup", ur: "ڈیٹا بیس بیک اپ", ar: "النسخ الاحتياطي" },
  navMessages: { en: "Messages", ur: "پیغامات", ar: "الرسائل" },
  navChildren: { en: "My Children", ur: "میرے بچے", ar: "أبنائي" },

  // Status labels
  present: { en: "Present", ur: "حاضر", ar: "حاضر" },
  absent: { en: "Absent", ur: "غیر حاضر", ar: "غائب" },
  late: { en: "Late", ur: "تاخیر", ar: "متأخر" },
  excused: { en: "Excused", ur: "رخصت", ar: "معذور" },
  paid: { en: "Paid", ur: "ادا شدہ", ar: "مدفوع" },
  partial: { en: "Partial", ur: "جزوی ادا شدہ", ar: "مدفوع جزئياً" },
  pending: { en: "Pending", ur: "زیر التوا", ar: "قيد الانتظار" },
  overdue: { en: "Overdue", ur: "واجب الادا مدت ختم", ar: "متأخر" },
  approved: { en: "Approved", ur: "منظور شدہ", ar: "مقبول" },
  rejected: { en: "Rejected", ur: "مسترد", ar: "مرفوض" },
  excellent: { en: "Excellent", ur: "ممتاز", ar: "ممتاز" },
  good: { en: "Good", ur: "اچھا", ar: "جيد" },
  needs_practice: { en: "Needs Practice", ur: "مشق درکار", ar: "يحتاج تدريب" },
  repeat: { en: "Repeat", ur: "دہرائیں", ar: "إعادة" },
  active: { en: "Active", ur: "فعال", ar: "نشط" },
  inactive: { en: "Inactive", ur: "غیر فعال", ar: "غير نشط" },
  graded: { en: "Graded", ur: "چیک شدہ", ar: "مُقيّم" },
  submitted: { en: "Submitted", ur: "جمع شدہ", ar: "مُسلّم" },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS;

export function t(key: TranslationKey, lang: Language): string {
  const entry = TRANSLATIONS[key];
  if (!entry) return key;
  return entry[lang] || entry.en;
}
