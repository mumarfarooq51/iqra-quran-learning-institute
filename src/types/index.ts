export type UserRole =
  | "super_admin"
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "accountant"
  | "librarian"
  | "department_head";

export type AccountStatus =
  | "PENDING_APPROVAL"
  | "ACTIVE"
  | "REJECTED"
  | "SUSPENDED";

export type Language = "en" | "ur" | "ar";

export interface SessionUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  preferredLang: Language;
  avatarInitials: string;
}

export interface DbUser {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  gender: string | null;
  country: string | null;
  preferred_lang: Language;
  is_active: number;
  avatar_initials: string;
  bio: string | null;
  specialization: string | null;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: number;
  code: string;
  slug: string;
  title_en: string;
  title_ur: string;
  title_ar: string;
  description_en: string;
  description_ur: string;
  description_ar: string;
  category: string;
  level: string;
  duration_months: number;
  duration_label?: string;
  sessions_per_week: number;
  monthly_fee: number;
  is_free?: number;
  max_students?: number;
  thumbnail_url?: string | null;
  department?: string;
  assigned_teacher_id?: number | null;
  teacher_name?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  requirements?: string;
  learning_outcomes?: string;
  course_language?: string;
  status?: "draft" | "published" | "archived";
  syllabus_json: string;
  is_featured: number;
  is_active: number;
  enrollment_count?: number;
  section_count?: number;
  lesson_count?: number;
  created_at: string;
  updated_at?: string | null;
}

export interface CourseSection {
  id: number;
  course_id: number;
  title: string;
  section_type: "section" | "module";
  description: string | null;
  sort_order: number;
  created_at: string;
  lessons?: CourseLesson[];
}

export interface CourseLesson {
  id: number;
  course_id: number;
  section_id: number;
  title: string;
  lesson_type: "lesson" | "video" | "audio" | "pdf" | "document" | "assignment" | "quiz" | "exam";
  content_text: string | null;
  resource_url: string | null;
  duration_minutes: number | null;
  is_preview: number;
  sort_order: number;
  created_at: string;
}

export interface InstitutionSettings {
  institute_name_en: string;
  institute_name_ur: string;
  institute_name_ar: string;
  tagline_en: string;
  tagline_ur: string;
  tagline_ar: string;
  contact_email: string;
  contact_phone: string;
  whatsapp: string;
  address_en: string;
  address_ur: string;
  address_ar: string;
  academic_term: string;
  currency: string;
  currency_symbol: string;
  admissions_open: string;
  timezone: string;
  founded_year: string;
}

export const ROLE_HOME: Record<UserRole, string> = {
  super_admin: "/portal/super-admin",
  admin: "/portal/admin",
  teacher: "/portal/teacher",
  student: "/portal/student",
  parent: "/portal/parent",
  accountant: "/portal/accountant",
  librarian: "/portal/student",
  department_head: "/portal/admin",
};

export const ROLE_LABELS: Record<UserRole, Record<Language, string>> = {
  super_admin: { en: "Super Admin", ur: "سپر ایڈمن", ar: "المدير العام" },
  admin: { en: "Admin", ur: "ایڈمن", ar: "المدير" },
  teacher: { en: "Teacher", ur: "استاد / معلم", ar: "المعلم" },
  student: { en: "Student", ur: "طالب علم", ar: "الطالب" },
  parent: { en: "Parent", ur: "والدین / سرپرست", ar: "ولي الأمر" },
  accountant: { en: "Accountant", ur: "اکاؤنٹنٹ", ar: "المحاسب" },
  librarian: { en: "Librarian", ur: "لائبریرین", ar: "أمين المكتبة" },
  department_head: { en: "Department Head", ur: "شعبہ کے سربراہ", ar: "رئيس القسم" },
};

export const PUBLIC_REGISTERABLE_ROLES: UserRole[] = [
  "student",
  "teacher",
  "parent",
  "accountant",
  "librarian",
  "department_head",
];
