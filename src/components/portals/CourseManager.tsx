"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Archive,
  CheckCircle2,
  XCircle,
  BookOpen,
  Layers,
  Users,
  Upload,
  ArrowUp,
  ArrowDown,
  Video,
  Headphones,
  FileText,
  FileDown,
  ClipboardCheck,
  HelpCircle,
  Award,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Globe,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, formatDate, pickLang } from "@/lib/utils";
import type { Course, CourseLesson, CourseSection } from "@/types";

interface CourseManagerResponse {
  courses: Course[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  summary: {
    totalCourses: number;
    activeCourses: number;
    draftCourses: number;
    publishedCourses: number;
    archivedCourses: number;
    freeCourses: number;
    paidCourses: number;
    totalEnrollments: number;
  };
  teachers: Array<{ id: number; full_name: string; specialization: string | null }>;
  departments: string[];
}

const DEFAULT_FORM = {
  code: "",
  titleEn: "",
  titleUr: "",
  titleAr: "",
  slug: "",
  thumbnailUrl: "",
  descriptionEn: "",
  descriptionUr: "",
  descriptionAr: "",
  department: "Quran Studies",
  category: "nazra",
  level: "beginner",
  assignedTeacherId: "",
  durationMonths: "6",
  durationLabel: "6 Months",
  sessionsPerWeek: "5",
  startDate: "",
  endDate: "",
  monthlyFee: "50",
  isFree: false,
  maxStudents: "50",
  requirements: "",
  learningOutcomes: "",
  courseLanguage: "English / Urdu / Arabic",
  status: "published" as "draft" | "published" | "archived",
};

const LESSON_ICON: Record<string, typeof FileText> = {
  lesson: BookOpen,
  video: Video,
  audio: Headphones,
  pdf: FileText,
  document: FileDown,
  assignment: ClipboardCheck,
  quiz: HelpCircle,
  exam: Award,
};

function slugifyLocal(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function CourseManager({
  currencySymbol = "$",
  canManageMeta = true,
  onChanged,
}: {
  currencySymbol?: string;
  canManageMeta?: boolean;
  onChanged?: () => void;
}) {
  const { lang, dir } = useLanguage();
  const { toast } = useToast();
  const isUr = lang === "ur";
  const isAr = lang === "ar";
  const tr = (en: string, ur: string, ar: string) => (isUr ? ur : isAr ? ar : en);

  const [data, setData] = useState<CourseManagerResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [category, setCategory] = useState("all");
  const [teacherId, setTeacherId] = useState("all");
  const [status, setStatus] = useState("all");
  const [pricing, setPricing] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  // Course Create/Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // View Details Modal
  const [viewCourse, setViewCourse] = useState<Course | null>(null);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleteWarning, setDeleteWarning] = useState<string | null>(null);
  const [deleteActiveEnrollments, setDeleteActiveEnrollments] = useState(0);
  const [deleting, setDeleting] = useState(false);

  // Content Management Modal
  const [contentCourse, setContentCourse] = useState<Course | null>(null);
  const [sections, setSections] = useState<CourseSection[]>([]);
  const [secForm, setSecForm] = useState({ title: "", sectionType: "module", description: "" });
  const [lessonForm, setLessonForm] = useState({
    sectionId: "",
    title: "",
    lessonType: "lesson",
    contentText: "",
    resourceUrl: "",
    durationMinutes: "15",
    isPreview: false,
  });
  const [lessonUploading, setLessonUploading] = useState(false);

  // Enrollments Modal
  const [enrollCourse, setEnrollCourse] = useState<Course | null>(null);
  const [enrollData, setEnrollData] = useState<{
    enrollments: Array<Record<string, unknown>>;
    classes: Array<{ id: number; name: string }>;
    students: Array<{ id: number; full_name: string; email: string }>;
  } | null>(null);
  const [enrollStudentId, setEnrollStudentId] = useState("");
  const [enrollClassId, setEnrollClassId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search,
        department,
        category,
        teacherId,
        status,
        pricing,
        sort,
        page: String(page),
        limit: "8",
      });
      const res = await fetch(`/api/admin/courses?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [search, department, category, teacherId, status, pricing, sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUploadFile = async (
    file: File,
    target: "thumbnail" | "lesson"
  ) => {
    const fd = new FormData();
    fd.append("file", file);
    if (target === "thumbnail") setUploading(true);
    else setLessonUploading(true);
    try {
      const res = await fetch("/api/admin/courses/upload", { method: "POST", body: fd });
      const out = await res.json();
      if (!res.ok) {
        toast(out.error || "Upload failed.", "error");
        return;
      }
      if (target === "thumbnail") {
        setForm((f) => ({ ...f, thumbnailUrl: out.url }));
      } else {
        setLessonForm((f) => ({ ...f, resourceUrl: out.url }));
      }
      toast(tr("File uploaded successfully!", "فائل کامیابی سے اپ لوڈ ہو گئی!", "تم رفع الملف بنجاح!"), "success");
    } finally {
      if (target === "thumbnail") setUploading(false);
      else setLessonUploading(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setFormOpen(true);
  };

  const openEdit = (c: Course) => {
    setEditingId(c.id);
    setForm({
      code: c.code || "",
      titleEn: c.title_en || "",
      titleUr: c.title_ur || "",
      titleAr: c.title_ar || "",
      slug: c.slug || "",
      thumbnailUrl: c.thumbnail_url || "",
      descriptionEn: c.description_en || "",
      descriptionUr: c.description_ur || "",
      descriptionAr: c.description_ar || "",
      department: c.department || "Quran Studies",
      category: c.category || "nazra",
      level: c.level || "beginner",
      assignedTeacherId: c.assigned_teacher_id ? String(c.assigned_teacher_id) : "",
      durationMonths: String(c.duration_months || 6),
      durationLabel: c.duration_label || `${c.duration_months || 6} Months`,
      sessionsPerWeek: String(c.sessions_per_week || 5),
      startDate: c.start_date || "",
      endDate: c.end_date || "",
      monthlyFee: String(c.monthly_fee ?? 0),
      isFree: Boolean(c.is_free),
      maxStudents: String(c.max_students || 50),
      requirements: c.requirements || "",
      learningOutcomes: c.learning_outcomes || "",
      courseLanguage: c.course_language || "English / Urdu / Arabic",
      status: (c.status || "published") as "draft" | "published" | "archived",
    });
    setFormOpen(true);
  };

  const submitCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.titleEn.trim().length < 2) {
      toast(tr("Course title must be at least 2 characters.", "کورس کا نام کم از کم 2 حروف کا ہونا چاہیے۔", "يجب أن يكون عنوان الدورة حرفين على الأقل."), "error");
      return;
    }
    if (form.descriptionEn.trim().length < 5) {
      toast(tr("Description must be at least 5 characters.", "تفصیل کم از کم 5 حروف کی ہونی چاہیے۔", "يجب أن يكون الوصف 5 أحرف على الأقل."), "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        type: "course",
        code: form.code.trim() || undefined,
        slug: form.slug.trim() || undefined,
        department: form.department.trim() || "Quran Studies",
        assignedTeacherId: form.assignedTeacherId ? Number(form.assignedTeacherId) : null,
        durationMonths: Number(form.durationMonths) || 6,
        durationLabel: form.durationLabel.trim() || `${Number(form.durationMonths) || 6} Months`,
        sessionsPerWeek: Number(form.sessionsPerWeek) || 5,
        monthlyFee: form.isFree ? 0 : Number(form.monthlyFee) || 0,
        maxStudents: Number(form.maxStudents) || 50,
      };
      const url = editingId ? `/api/admin/courses/${editingId}` : "/api/admin/courses";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { action: "update", ...payload } : payload),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(out.error || "Could not save course.", "error");
        return;
      }
      toast(
        editingId
          ? tr("Course updated successfully!", "کورس کامیابی سے اپ ڈیٹ ہو گیا!", "تم تحديث الدورة بنجاح!")
          : tr("Course created successfully!", "نیا کورس کامیابی سے شامل ہو گیا!", "تم إنشاء الدورة بنجاح!"),
        "success"
      );
      setFormOpen(false);
      load();
      onChanged?.();
    } catch {
      toast(tr("Network error while saving course.", "کورس محفوظ کرتے وقت نیٹ ورک خرابی۔", "خطأ في الشبكة أثناء حفظ الدورة."), "error");
    } finally {
      setSaving(false);
    }
  };

  const quickAction = async (c: Course, action: "publish" | "unpublish" | "archive"): Promise<boolean> => {
    const res = await fetch(`/api/admin/courses/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Action failed.", "error");
      return false;
    }
    toast(
      action === "publish"
        ? tr("Course published!", "کورس شائع کر دیا گیا!", "تم نشر الدورة!")
        : action === "unpublish"
          ? tr("Moved to Draft.", "ڈرافٹ میں منتقل کر دیا گیا۔", "تم النقل إلى المسودة.")
          : tr("Course archived safely.", "کورس محفوظ کر لیا گیا۔", "تم أرشفة الدورة."),
      "success"
    );
    load();
    onChanged?.();
    return true;
  };

  const confirmDelete = async (force = false) => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteWarning(null);
    try {
      const url = `/api/admin/courses/${deleteTarget.id}${force ? "?force=1" : ""}`;
      const res = await fetch(url, { method: "DELETE" });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        const error = out.error || "Cannot delete this course.";
        setDeleteWarning(error);
        if (res.status === 409 && out.canArchive && Number(out.activeEnrollments) > 0) {
          setDeleteActiveEnrollments(Number(out.activeEnrollments));
        }
        if (res.status !== 409) toast(error, "error");
        return;
      }
      toast(tr("Course deleted permanently.", "کورس مستقل طور پر حذف کر دیا گیا۔", "تم حذف الدورة نهائياً."), "success");
      setDeleteTarget(null);
      setDeleteWarning(null);
      setDeleteActiveEnrollments(0);
      load();
      onChanged?.();
    } catch {
      setDeleteWarning("Network error while deleting course. Please try again.");
      toast("Network error while deleting course.", "error");
    } finally {
      setDeleting(false);
    }
  };

  // Content management loaders & actions
  const openContent = async (c: Course) => {
    setContentCourse(c);
    const res = await fetch(`/api/admin/courses/${c.id}/content`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      const loadedSections: CourseSection[] = json.sections || [];
      setSections(loadedSections);
      setLessonForm((f) => {
        const stillExists = loadedSections.some((sec) => String(sec.id) === f.sectionId);
        return {
          ...f,
          sectionId: stillExists
            ? f.sectionId
            : loadedSections[0]
              ? String(loadedSections[0].id)
              : "",
        };
      });
    } else {
      const out = await res.json().catch(() => ({}));
      toast(out.error || "Could not load course content.", "error");
    }
  };

  const addSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contentCourse) return;
    try {
      const res = await fetch(`/api/admin/courses/${contentCourse.id}/content`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "section", ...secForm }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(out.error || "Could not add section.", "error");
        return;
      }
      setSecForm({ title: "", sectionType: "module", description: "" });
      toast(tr("Section added!", "سیکشن شامل کر دیا گیا!", "تمت إضافة القسم!"), "success");
      openContent(contentCourse);
      load();
    } catch {
      toast("Network error while adding section.", "error");
    }
  };

  const addLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contentCourse || !lessonForm.sectionId) return;
    try {
      const res = await fetch(`/api/admin/courses/${contentCourse.id}/content`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "lesson",
          ...lessonForm,
          durationMinutes: lessonForm.durationMinutes ? Number(lessonForm.durationMinutes) : null,
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(out.error || "Could not add lesson.", "error");
        return;
      }
      setLessonForm((f) => ({ ...f, title: "", contentText: "", resourceUrl: "", isPreview: false }));
      toast(tr("Lesson added!", "سبق شامل کر دیا گیا!", "تمت إضافة الدرس!"), "success");
      openContent(contentCourse);
      load();
    } catch {
      toast("Network error while adding lesson.", "error");
    }
  };

  const moveLesson = async (lesson: CourseLesson, action: "move_up" | "move_down") => {
    if (!contentCourse) return;
    await fetch(`/api/admin/courses/${contentCourse.id}/content`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "lesson", id: lesson.id, action }),
    });
    openContent(contentCourse);
  };

  const deleteContent = async (entity: "section" | "lesson", itemId: number) => {
    if (!contentCourse) return;
    try {
      const res = await fetch(`/api/admin/courses/${contentCourse.id}/content?entity=${entity}&itemId=${itemId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const out = await res.json().catch(() => ({}));
        toast(out.error || "Failed to delete content item.", "error");
        return;
      }
      toast(tr("Removed.", "حذف کر دیا گیا۔", "تم الحذف."), "info");
      openContent(contentCourse);
      load();
    } catch {
      toast("Network error while deleting content.", "error");
    }
  };

  // Enrollment modal
  const openEnrollments = async (c: Course) => {
    setEnrollCourse(c);
    const res = await fetch(`/api/admin/courses/${c.id}/enrollments`);
    if (res.ok) {
      const json = await res.json();
      setEnrollData(json);
      setEnrollClassId(json.classes?.[0] ? String(json.classes[0].id) : "");
    }
  };

  const enrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollCourse || !enrollStudentId) return;
    const res = await fetch(`/api/admin/courses/${enrollCourse.id}/enrollments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: Number(enrollStudentId), classId: enrollClassId ? Number(enrollClassId) : null }),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Enrollment failed.", "error");
      return;
    }
    toast(tr("Student enrolled!", "طالب علم کا داخلہ ہو گیا!", "تم تسجيل الطالب!"), "success");
    setEnrollStudentId("");
    openEnrollments(enrollCourse);
    load();
  };

  const removeEnrollment = async (enrollmentId: number) => {
    if (!enrollCourse) return;
    await fetch(`/api/admin/courses/${enrollCourse.id}/enrollments?enrollmentId=${enrollmentId}`, {
      method: "DELETE",
    });
    openEnrollments(enrollCourse);
    load();
  };

  const s = data?.summary;

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      {s && (
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
          {[
            { label: tr("Total Courses", "کل کورسز", "إجمالي الدورات"), value: s.totalCourses, color: "bg-[#e7f3ee] text-[#0b3d2e]" },
            { label: tr("Active", "فعال", "النشطة"), value: s.activeCourses, color: "bg-emerald-50 text-emerald-800" },
            { label: tr("Published", "شائع شدہ", "المنشورة"), value: s.publishedCourses, color: "bg-teal-50 text-teal-800" },
            { label: tr("Draft", "ڈرافٹ", "المسودات"), value: s.draftCourses, color: "bg-amber-50 text-amber-800" },
            { label: tr("Free", "مفت", "مجانية"), value: s.freeCourses, color: "bg-sky-50 text-sky-800" },
            { label: tr("Paid", "فیس والے", "مدفوعة"), value: s.paidCourses, color: "bg-[#faf3e1] text-[#8a6510]" },
            { label: tr("Enrollments", "کل داخلے", "التسجيلات"), value: s.totalEnrollments, color: "bg-indigo-50 text-indigo-800" },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border border-[#dde5e1] p-4 ${k.color}`}>
              <p className="text-[11px] font-bold uppercase tracking-wide opacity-80 truncate">{k.label}</p>
              <p className="text-2xl font-bold mt-1">{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search, Filters & Add Button */}
      <div className="card-elevated p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0b3d2e]">
              {tr("Course Management System", "کورس مینجمنٹ سسٹم", "نظام إدارة الدورات")}
            </h2>
            <p className="text-xs text-[#53665e]">
              {tr(
                "Create, edit, publish, archive, delete, and structure full curriculum content.",
                "تمام کورسز بنائیں، ترمیم کریں، شائع کریں، محفوظ کریں اور اسباق کا مکمل مواد ترتیب دیں۔",
                "إنشاء وتعديل ونشر وأرشفة وحذف الدورات وإدارة كامل المحتوى التعليمي."
              )}
            </p>
          </div>
          {canManageMeta && (
            <button type="button" onClick={openCreate} className="btn-primary shrink-0">
              <Plus className="h-4 w-4" />
              <span>{tr("Add New Course", "نیا کورس شامل کریں", "إضافة دورة جديدة")}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-[#53665e] absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={tr("Search course name or code...", "کورس کا نام یا کوڈ تلاش کریں...", "ابحث باسم الدورة أو الرمز...")}
              className="input-field !ps-9 !py-2 !text-xs"
            />
          </div>

          <select
            value={department}
            onChange={(e) => { setDepartment(e.target.value); setPage(1); }}
            className="input-field !py-2 !text-xs"
          >
            <option value="all">{tr("All Departments", "تمام شعبہ جات", "جميع الأقسام")}</option>
            {(data?.departments || []).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>

          <select
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            className="input-field !py-2 !text-xs"
          >
            <option value="all">{tr("All Categories", "تمام اقسام", "جميع التصنيفات")}</option>
            <option value="qaida">Qaida</option>
            <option value="nazra">Nazra</option>
            <option value="hifz">Hifz</option>
            <option value="tajweed">Tajweed</option>
            <option value="arabic">Arabic</option>
            <option value="tafseer">Tafseer</option>
            <option value="islamic_studies">Islamic Studies</option>
          </select>

          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="input-field !py-2 !text-xs"
          >
            <option value="all">{tr("All Statuses", "تمام حیثیتیں", "جميع الحالات")}</option>
            <option value="published">{tr("Published", "شائع شدہ", "منشور")}</option>
            <option value="draft">{tr("Draft", "ڈرافٹ", "مسودة")}</option>
            <option value="archived">{tr("Archived", "محفوظ شدہ", "مؤرشف")}</option>
          </select>

          <select
            value={pricing}
            onChange={(e) => { setPricing(e.target.value); setPage(1); }}
            className="input-field !py-2 !text-xs"
          >
            <option value="all">{tr("Free & Paid", "مفت اور فیس والے", "مجاني ومدفوع")}</option>
            <option value="free">{tr("Free Only", "صرف مفت", "مجاني فقط")}</option>
            <option value="paid">{tr("Paid Only", "صرف فیس والے", "مدفوع فقط")}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={teacherId}
              onChange={(e) => { setTeacherId(e.target.value); setPage(1); }}
              className="input-field !w-auto !py-1.5 !text-xs"
            >
              <option value="all">{tr("All Teachers", "تمام اساتذہ", "جميع المعلمين")}</option>
              {(data?.teachers || []).map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="input-field !w-auto !py-1.5 !text-xs"
            >
              <option value="newest">{tr("Sort: Newest", "ترتیب: جدید ترین", "الأحدث")}</option>
              <option value="oldest">{tr("Sort: Oldest", "ترتیب: قدیم ترین", "الأقدم")}</option>
              <option value="title_asc">{tr("Sort: Title A–Z", "ترتیب: نام الف–ی", "العنوان أ–ي")}</option>
              <option value="price_asc">{tr("Sort: Price Low–High", "ترتیب: کم سے زیادہ فیس", "السعر من الأقل")}</option>
              <option value="price_desc">{tr("Sort: Price High–Low", "ترتیب: زیادہ سے کم فیس", "السعر من الأعلى")}</option>
              <option value="enrollments">{tr("Sort: Most Enrolled", "ترتیب: زیادہ داخلے", "الأكثر تسجيلاً")}</option>
            </select>
          </div>
          <span className="text-[#53665e]">
            {tr(
              `Showing ${data?.courses.length || 0} of ${data?.pagination.total || 0} courses`,
              `${data?.pagination.total || 0} میں سے ${data?.courses.length || 0} کورسز دکھائے جا رہے ہیں`,
              `عرض ${data?.courses.length || 0} من ${data?.pagination.total || 0} دورة`
            )}
          </span>
        </div>
      </div>

      {/* Course Data Table */}
      <div className="card-elevated overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-[#53665e]">
            {tr("Loading courses...", "کورسز لوڈ ہو رہے ہیں...", "جاري تحميل الدورات...")}
          </div>
        ) : !data || data.courses.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <BookOpen className="h-10 w-10 text-[#9bb1a7] mx-auto" />
            <p className="text-sm font-semibold text-[#0b3d2e]">
              {tr("No courses matched your filters.", "کوئی کورس نہیں ملا۔", "لا توجد دورات مطابقة.")}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                <tr>
                  <th className="px-4 py-3 text-start">{tr("Course", "کورس", "الدورة")}</th>
                  <th className="px-4 py-3 text-start">{tr("Dept & Teacher", "شعبہ اور استاد", "القسم والمعلم")}</th>
                  <th className="px-4 py-3 text-start">{tr("Fee", "فیس", "الرسوم")}</th>
                  <th className="px-4 py-3 text-start">{tr("Content", "مواد", "المحتوى")}</th>
                  <th className="px-4 py-3 text-start">{tr("Status", "حیثیت", "الحالة")}</th>
                  <th className="px-4 py-3 text-end">{tr("Actions", "اقدامات", "الإجراءات")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3f0]">
                {data.courses.map((c) => {
                  const st = c.status || "published";
                  return (
                    <tr key={c.id} className="hover:bg-[#fafaf7] align-top">
                      <td className="px-4 py-3.5 min-w-[230px]">
                        <div className="flex items-start gap-3">
                          {c.thumbnail_url ? (
                            <img
                              src={c.thumbnail_url}
                              alt={c.title_en}
                              className="h-12 w-16 rounded-lg object-cover border border-[#dde5e1] shrink-0"
                            />
                          ) : (
                            <div className="h-12 w-16 rounded-lg bg-[#0b3d2e] text-[#f3d27a] flex items-center justify-center shrink-0">
                              <ImageIcon className="h-5 w-5 opacity-80" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-[#0b3d2e] truncate max-w-[210px]">
                              {pickLang(lang, { en: c.title_en, ur: c.title_ur, ar: c.title_ar })}
                            </p>
                            <p className="text-[11px] text-[#53665e] font-mono">
                              {c.code} • <span className="capitalize">{c.category}</span> • <span className="capitalize">{c.level.replace("_", " ")}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-[#0f513c]">{c.department || "Quran Studies"}</p>
                        <p className="text-[#53665e] mt-0.5">{c.teacher_name || tr("Unassigned", "مقرر نہیں", "غير محدد")}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                        {c.is_free ? (
                          <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-bold border border-sky-200">
                            {tr("FREE", "مفت", "مجاني")}
                          </span>
                        ) : (
                          <span className="font-bold text-[#0b3d2e]">
                            {formatCurrency(c.monthly_fee, currencySymbol)}
                          </span>
                        )}
                        <p className="text-[#53665e] mt-1">{c.duration_label || `${c.duration_months} mo`}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#53665e] whitespace-nowrap">
                        <p>{c.section_count || 0} {tr("sections", "سیکشنز", "أقسام")}</p>
                        <p>{c.lesson_count || 0} {tr("lessons", "اسباق", "دروس")}</p>
                        <p className="font-semibold text-[#0f513c]">{c.enrollment_count || 0} / {c.max_students || 50} {tr("enrolled", "داخلے", "مسجل")}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={st === "published" ? "active" : st === "draft" ? "pending" : "inactive"}
                          label={
                            st === "published"
                              ? tr("Published", "شائع شدہ", "منشور")
                              : st === "draft"
                                ? tr("Draft", "ڈرافٹ", "مسودة")
                                : tr("Archived", "محفوظ", "مؤرشف")
                          }
                        />
                      </td>
                      <td className="px-4 py-3.5 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 flex-wrap justify-end">
                          <button type="button" title={tr("View Details", "تفصیلات دیکھیں", "التفاصيل")} onClick={() => setViewCourse(c)} className="p-1.5 rounded-lg text-[#0f513c] hover:bg-[#e7f3ee] cursor-pointer">
                            <Eye className="h-4 w-4" />
                          </button>
                          <button type="button" title={tr("Manage Content", "مواد منظم کریں", "إدارة المحتوى")} onClick={() => openContent(c)} className="p-1.5 rounded-lg text-[#8a6510] hover:bg-[#faf3e1] cursor-pointer">
                            <Layers className="h-4 w-4" />
                          </button>
                          {canManageMeta && (
                            <>
                              <button type="button" title={tr("Manage Enrollments", "داخلے دیکھیں", "إدارة التسجيلات")} onClick={() => openEnrollments(c)} className="p-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50 cursor-pointer">
                                <Users className="h-4 w-4" />
                              </button>
                              <button type="button" title={tr("Edit Course", "ترمیم کریں", "تعديل")} onClick={() => openEdit(c)} className="p-1.5 rounded-lg text-sky-700 hover:bg-sky-50 cursor-pointer">
                                <Pencil className="h-4 w-4" />
                              </button>
                              {st !== "published" ? (
                                <button type="button" title={tr("Publish", "شائع کریں", "نشر")} onClick={() => quickAction(c, "publish")} className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer">
                                  <CheckCircle2 className="h-4 w-4" />
                                </button>
                              ) : (
                                <button type="button" title={tr("Unpublish", "ڈرافٹ بنائیں", "إلغاء النشر")} onClick={() => quickAction(c, "unpublish")} className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer">
                                  <XCircle className="h-4 w-4" />
                                </button>
                              )}
                              {st !== "archived" && (
                                <button type="button" title={tr("Archive", "محفوظ کریں", "أرشفة")} onClick={() => quickAction(c, "archive")} className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer">
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button type="button" title={tr("Delete", "حذف کریں", "حذف")} onClick={() => {
                                setDeleteTarget(c);
                                setDeleteWarning(null);
                                setDeleteActiveEnrollments(Number(c.enrollment_count || 0));
                              }} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {data && data.pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-[#eef3f0] flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-outline !py-1.5 !px-3 !text-xs disabled:opacity-40"
            >
              {dir === "rtl" ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
              <span>{tr("Previous", "پچھلا", "السابق")}</span>
            </button>
            <span className="font-semibold text-[#0b3d2e]">
              {tr(`Page ${page} of ${data.pagination.totalPages}`, `صفحہ ${page} از ${data.pagination.totalPages}`, `صفحة ${page} من ${data.pagination.totalPages}`)}
            </span>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
              className="btn-outline !py-1.5 !px-3 !text-xs disabled:opacity-40"
            >
              <span>{tr("Next", "اگلا", "التالي")}</span>
              {dir === "rtl" ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Course Modal (All 22 Fields) */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingId
            ? tr("Edit Course", "کورس میں ترمیم کریں", "تعديل الدورة")
            : tr("Add New Course", "نیا کورس شامل کریں", "إضافة دورة جديدة")
        }
        size="xl"
      >
        <form onSubmit={submitCourse} className="space-y-5">
          {/* Trilingual Titles */}
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Course Title (English) *</label>
              <input
                required
                className="input-field"
                value={form.titleEn}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((f) => ({
                    ...f,
                    titleEn: val,
                    slug: !editingId ? slugifyLocal(val) : f.slug,
                  }));
                }}
                placeholder="e.g. Advanced Tajweed Mastery"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">کورس کا عنوان (اردو)</label>
              <input
                dir="rtl"
                className="input-field text-start"
                value={form.titleUr}
                onChange={(e) => setForm({ ...form, titleUr: e.target.value })}
                placeholder="مثال: تجوید و مخارج کورس"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">عنوان الدورة (العربية)</label>
              <input
                dir="rtl"
                className="input-field text-start"
                value={form.titleAr}
                onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                placeholder="مثال: إتقان التجويد"
              />
            </div>
          </div>

          {/* Slug, Code, Status */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Course Slug (auto if blank)</label>
              <input
                className="input-field font-mono text-xs"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="advanced-tajweed-mastery (auto)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Course Code</label>
              <input
                className="input-field font-mono uppercase"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="IQR-601 (auto)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Course Status</label>
              <select
                className="input-field"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as "draft" | "published" | "archived" })}
              >
                <option value="draft">{tr("Draft (Hidden)", "ڈرافٹ (خفیہ)", "مسودة")}</option>
                <option value="published">{tr("Published (Live)", "شائع شدہ (عوام کے لیے)", "منشور")}</option>
                <option value="archived">{tr("Archived", "محفوظ شدہ", "مؤرشف")}</option>
              </select>
            </div>
          </div>

          {/* Thumbnail Upload & Preview */}
          <div className="rounded-xl border border-dashed border-[#9bb1a7] bg-[#f4f7f5] p-4 flex flex-col sm:flex-row items-center gap-4">
            {form.thumbnailUrl ? (
              <img
                src={form.thumbnailUrl}
                alt="Preview"
                className="h-20 w-32 rounded-lg object-cover border border-[#dde5e1] shrink-0"
              />
            ) : (
              <div className="h-20 w-32 rounded-lg bg-[#0b3d2e]/10 flex items-center justify-center text-[#0f513c] shrink-0">
                <ImageIcon className="h-6 w-6" />
              </div>
            )}
            <div className="flex-1 w-full space-y-2">
              <label className="block text-xs font-semibold text-[#0b3d2e]">
                {tr("Course Thumbnail / Image", "کورس کی تصویر", "صورة الدورة")}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-outline !py-1.5 !px-3 !text-xs cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading ? "Uploading..." : tr("Upload Image", "تصویر اپ لوڈ کریں", "رفع صورة")}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadFile(f, "thumbnail");
                    }}
                  />
                </label>
                <input
                  className="input-field !py-1.5 !text-xs flex-1 min-w-[180px]"
                  placeholder="Or paste image URL..."
                  value={form.thumbnailUrl}
                  onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Trilingual Descriptions */}
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Description (English) *</label>
              <textarea
                required
                rows={3}
                className="input-field"
                value={form.descriptionEn}
                onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">تفصیل (اردو)</label>
              <textarea
                dir="rtl"
                rows={3}
                className="input-field text-start"
                value={form.descriptionUr}
                onChange={(e) => setForm({ ...form, descriptionUr: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">الوصف (العربية)</label>
              <textarea
                dir="rtl"
                rows={3}
                className="input-field text-start"
                value={form.descriptionAr}
                onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
              />
            </div>
          </div>

          {/* Academic Metadata */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Department</label>
              <input
                className="input-field"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="e.g. Hifz Department"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Category</label>
              <select className="input-field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="qaida">Qaida</option>
                <option value="nazra">Nazra</option>
                <option value="hifz">Hifz</option>
                <option value="tajweed">Tajweed</option>
                <option value="arabic">Arabic</option>
                <option value="tafseer">Tafseer</option>
                <option value="islamic_studies">Islamic Studies</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Level</label>
              <select className="input-field" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="all_levels">All Levels</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Assigned Teacher</label>
              <select
                className="input-field"
                value={form.assignedTeacherId}
                onChange={(e) => setForm({ ...form, assignedTeacherId: e.target.value })}
              >
                <option value="">Unassigned</option>
                {(data?.teachers || []).map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
              </select>
            </div>
          </div>

          {/* Schedule & Dates */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Duration (Months)</label>
              <input
                type="number"
                min={1}
                className="input-field"
                value={form.durationMonths}
                onChange={(e) =>
                  setForm({
                    ...form,
                    durationMonths: e.target.value,
                    durationLabel: e.target.value ? `${e.target.value} Months` : "",
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Duration Label</label>
              <input className="input-field" value={form.durationLabel} onChange={(e) => setForm({ ...form, durationLabel: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Start Date</label>
              <input type="date" className="input-field" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">End Date</label>
              <input type="date" className="input-field" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
          </div>

          {/* Pricing, Capacity & Language */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-[#0b3d2e] mb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isFree}
                  onChange={(e) => setForm({ ...form, isFree: e.target.checked, monthlyFee: e.target.checked ? "0" : form.monthlyFee })}
                />
                <span>{tr("Free Course", "مفت کورس", "دورة مجانية")}</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={form.isFree}
                className="input-field disabled:opacity-50"
                placeholder={`Price (${currencySymbol})`}
                value={form.isFree ? "0" : form.monthlyFee}
                onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Max Students</label>
              <input type="number" min={1} className="input-field" value={form.maxStudents} onChange={(e) => setForm({ ...form, maxStudents: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Sessions / Week</label>
              <input type="number" min={1} max={7} className="input-field" value={form.sessionsPerWeek} onChange={(e) => setForm({ ...form, sessionsPerWeek: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Course Language</label>
              <input className="input-field" value={form.courseLanguage} onChange={(e) => setForm({ ...form, courseLanguage: e.target.value })} />
            </div>
          </div>

          {/* Requirements & Outcomes */}
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Course Requirements</label>
              <textarea rows={2} className="input-field" value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Learning Outcomes</label>
              <textarea rows={2} className="input-field" value={form.learningOutcomes} onChange={(e) => setForm({ ...form, learningOutcomes: e.target.value })} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#eef3f0]">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-outline">
              {tr("Cancel", "منسوخ کریں", "إلغاء")}
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "..." : editingId ? tr("Save Changes", "تبدیلیاں محفوظ کریں", "حفظ التغييرات") : tr("Create Course", "کورس بنائیں", "إنشاء الدورة")}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Course Details Modal */}
      <Modal open={Boolean(viewCourse)} onClose={() => setViewCourse(null)} title={viewCourse ? pickLang(lang, { en: viewCourse.title_en, ur: viewCourse.title_ur, ar: viewCourse.title_ar }) : ""} size="lg">
        {viewCourse && (
          <div className="space-y-4 text-sm">
            {viewCourse.thumbnail_url && (
              <img src={viewCourse.thumbnail_url} alt={viewCourse.title_en} className="w-full h-48 object-cover rounded-xl border border-[#dde5e1]" />
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#e7f3ee] text-[#0b3d2e]">{viewCourse.code}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#faf3e1] text-[#8a6510] font-semibold">{viewCourse.department}</span>
              <span className="inline-flex items-center gap-1 text-[#53665e]"><Globe className="h-3.5 w-3.5" />{viewCourse.course_language}</span>
            </div>
            <p className="text-[#42554d] leading-relaxed">
              {pickLang(lang, { en: viewCourse.description_en, ur: viewCourse.description_ur, ar: viewCourse.description_ar })}
            </p>
            <div className="grid sm:grid-cols-2 gap-3 text-xs bg-[#f4f7f5] rounded-xl p-4">
              <p><strong>Teacher:</strong> {viewCourse.teacher_name || "Unassigned"}</p>
              <p><strong>Duration:</strong> {viewCourse.duration_label || `${viewCourse.duration_months} Months`}</p>
              <p><strong>Dates:</strong> {formatDate(viewCourse.start_date, lang)} — {formatDate(viewCourse.end_date, lang)}</p>
              <p><strong>Price:</strong> {viewCourse.is_free ? "FREE" : formatCurrency(viewCourse.monthly_fee, currencySymbol)}</p>
              <p><strong>Capacity:</strong> {viewCourse.enrollment_count || 0} / {viewCourse.max_students || 50}</p>
              <p><strong>Slug:</strong> <span className="font-mono">{viewCourse.slug}</span></p>
            </div>
            {viewCourse.requirements && (
              <div><h4 className="font-bold text-xs text-[#0b3d2e] uppercase">Requirements</h4><p className="text-xs text-[#53665e] mt-1">{viewCourse.requirements}</p></div>
            )}
            {viewCourse.learning_outcomes && (
              <div><h4 className="font-bold text-xs text-[#0b3d2e] uppercase">Learning Outcomes</h4><p className="text-xs text-[#53665e] mt-1">{viewCourse.learning_outcomes}</p></div>
            )}
          </div>
        )}
      </Modal>

      {/* Safe Delete Confirmation Modal */}
      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title={tr("Confirm Course Deletion", "کورس حذف کرنے کی تصدیق", "تأكيد حذف الدورة")} size="sm">
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[#42554d]">
              {tr(
                `Are you sure you want to permanently delete "${deleteTarget.title_en}"?`,
                `کیا آپ واقعی "${deleteTarget.title_ur || deleteTarget.title_en}" کو مستقل طور پر حذف کرنا چاہتے ہیں؟`,
                `هل أنت متأكد من حذف "${deleteTarget.title_ar || deleteTarget.title_en}"؟`
              )}
            </p>
            {(deleteWarning || deleteActiveEnrollments > 0) && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-2">
                <p>
                  {deleteWarning ||
                    tr(
                      `This course has ${deleteActiveEnrollments} active enrollment(s). Archive it to keep student records, or permanently delete the course and its enrollments.`,
                      `اس کورس میں ${deleteActiveEnrollments} فعال داخلے ہیں۔ طلبہ کا ریکارڈ محفوظ رکھنے کے لیے آرکائیو کریں، یا کورس اور داخلے مستقل حذف کریں۔`,
                      `توجد ${deleteActiveEnrollments} تسجيلات نشطة. قم بأرشفة الدورة لحفظ سجلات الطلاب، أو احذف الدورة وتسجيلاتها نهائياً.`
                    )}
                </p>
                {deleteActiveEnrollments > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={async () => {
                        const archived = await quickAction(deleteTarget, "archive");
                        if (archived) {
                          setDeleteTarget(null);
                          setDeleteWarning(null);
                          setDeleteActiveEnrollments(0);
                        }
                      }}
                      className="btn-gold !py-1.5 !px-3 !text-xs disabled:opacity-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>{tr("Archive Safely Instead", "حذف کرنے کے بجائے محفوظ کریں", "أرشفة بدلاً من الحذف")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => confirmDelete(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{deleting ? tr("Deleting...", "حذف ہو رہا ہے...", "جارٍ الحذف...") : tr("Force Delete Anyway", "پھر بھی مستقل حذف کریں", "حذف نهائي")}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" disabled={deleting} onClick={() => setDeleteTarget(null)} className="btn-outline disabled:opacity-50">
                {tr("Cancel", "منسوخ", "إلغاء")}
              </button>
              {deleteActiveEnrollments === 0 && (
                <button type="button" disabled={deleting} onClick={() => confirmDelete(false)} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-50">
                  <Trash2 className="h-4 w-4" />
                  <span>{deleting ? tr("Deleting...", "حذف ہو رہا ہے...", "جارٍ الحذف...") : tr("Delete", "حذف کریں", "حذف")}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Course Content Manager Modal (Sections, Modules, Lessons, Video, Audio, PDF, Quiz, Exam) */}
      <Modal
        open={Boolean(contentCourse)}
        onClose={() => setContentCourse(null)}
        title={contentCourse ? `${tr("Manage Content", "کورس کا مواد", "إدارة المحتوى")}: ${pickLang(lang, { en: contentCourse.title_en, ur: contentCourse.title_ur, ar: contentCourse.title_ar })}` : ""}
        size="xl"
      >
        <div className="space-y-6">
          {/* Add Section / Module */}
          <form onSubmit={addSection} className="rounded-xl border border-[#dde5e1] bg-[#f4f7f5] p-4 grid sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-[#42554d] mb-1">New Section / Module Title</label>
              <input required className="input-field !py-2 !text-xs" placeholder="e.g. Module 2: Noon Sakinah Rules" value={secForm.title} onChange={(e) => setSecForm({ ...secForm, title: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Type</label>
              <select className="input-field !py-2 !text-xs" value={secForm.sectionType} onChange={(e) => setSecForm({ ...secForm, sectionType: e.target.value })}>
                <option value="module">Module</option>
                <option value="section">Section</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Description</label>
              <input className="input-field !py-2 !text-xs" value={secForm.description} onChange={(e) => setSecForm({ ...secForm, description: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary !py-2 !text-xs w-full">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          {/* Add Lesson / Resource */}
          {sections.length > 0 && (
            <form onSubmit={addLesson} className="rounded-xl border border-[#c9972c]/40 bg-[#fffdf8] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase text-[#0b3d2e]">Add Lesson / Media / Assessment</h4>
              <div className="grid sm:grid-cols-4 gap-2.5">
                <select required className="input-field !py-2 !text-xs" value={lessonForm.sectionId} onChange={(e) => setLessonForm({ ...lessonForm, sectionId: e.target.value })}>
                  {sections.map((sec) => <option key={sec.id} value={sec.id}>{sec.title}</option>)}
                </select>
                <input required className="input-field !py-2 !text-xs sm:col-span-2" placeholder="Lesson / Video / Quiz Title" value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} />
                <select className="input-field !py-2 !text-xs" value={lessonForm.lessonType} onChange={(e) => setLessonForm({ ...lessonForm, lessonType: e.target.value })}>
                  <option value="lesson">Text Lesson</option>
                  <option value="video">Video Lecture</option>
                  <option value="audio">Audio Lecture</option>
                  <option value="pdf">PDF Notes</option>
                  <option value="document">Downloadable Doc</option>
                  <option value="assignment">Assignment</option>
                  <option value="quiz">Quiz</option>
                  <option value="exam">Exam</option>
                </select>
              </div>
              <div className="grid sm:grid-cols-4 gap-2.5 items-center">
                <input className="input-field !py-2 !text-xs sm:col-span-2" placeholder="Resource URL or upload file..." value={lessonForm.resourceUrl} onChange={(e) => setLessonForm({ ...lessonForm, resourceUrl: e.target.value })} />
                <label className="btn-outline !py-2 !text-xs cursor-pointer justify-center">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{lessonUploading ? "Uploading..." : "Upload File"}</span>
                  <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadFile(f, "lesson"); }} />
                </label>
                <input type="number" min={1} className="input-field !py-2 !text-xs" placeholder="Minutes" value={lessonForm.durationMinutes} onChange={(e) => setLessonForm({ ...lessonForm, durationMinutes: e.target.value })} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input className="input-field !py-2 !text-xs flex-1 min-w-[200px]" placeholder="Brief notes / instructions..." value={lessonForm.contentText} onChange={(e) => setLessonForm({ ...lessonForm, contentText: e.target.value })} />
                <button type="submit" className="btn-primary !py-2 !text-xs">
                  <Plus className="h-3.5 w-3.5" /> Add Lesson
                </button>
              </div>
            </form>
          )}

          {/* Sections & Lessons List with Reordering */}
          <div className="space-y-3">
            {sections.map((sec) => (
              <div key={sec.id} className="rounded-xl border border-[#dde5e1] overflow-hidden">
                <div className="bg-[#e7f3ee] px-4 py-3 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#0f513c] me-2">{sec.section_type}</span>
                    <span className="font-bold text-sm text-[#0b3d2e]">{sec.title}</span>
                  </div>
                  <button type="button" onClick={() => deleteContent("section", sec.id)} className="text-rose-600 hover:bg-rose-50 p-1 rounded cursor-pointer">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="divide-y divide-[#eef3f0] bg-white">
                  {(sec.lessons || []).map((les, idx, arr) => {
                    const Icon = LESSON_ICON[les.lesson_type] || FileText;
                    return (
                      <div key={les.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 text-[#0f513c] shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0b3d2e] truncate">{les.title}</p>
                            <p className="text-[11px] text-[#53665e] capitalize">
                              {les.lesson_type} {les.duration_minutes ? `• ${les.duration_minutes} min` : ""}
                              {les.resource_url && (
                                <a href={les.resource_url} target="_blank" rel="noreferrer" className="text-[#0f513c] underline ms-2">
                                  Open Resource
                                </a>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button type="button" disabled={idx === 0} onClick={() => moveLesson(les, "move_up")} className="p-1 rounded hover:bg-[#f4f7f5] disabled:opacity-30 cursor-pointer"><ArrowUp className="h-3.5 w-3.5" /></button>
                          <button type="button" disabled={idx === arr.length - 1} onClick={() => moveLesson(les, "move_down")} className="p-1 rounded hover:bg-[#f4f7f5] disabled:opacity-30 cursor-pointer"><ArrowDown className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => deleteContent("lesson", les.id)} className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                      </div>
                    );
                  })}
                  {(sec.lessons || []).length === 0 && (
                    <div className="px-4 py-3 text-xs text-[#53665e]">No lessons added in this section yet.</div>
                  )}
                </div>
              </div>
            ))}
            {sections.length === 0 && (
              <p className="text-center text-sm text-[#53665e] py-6">Add your first section or module above to organize course content.</p>
            )}
          </div>
        </div>
      </Modal>

      {/* Manage Enrollments Modal */}
      <Modal
        open={Boolean(enrollCourse)}
        onClose={() => setEnrollCourse(null)}
        title={enrollCourse ? `${tr("Enrollments", "داخلے", "التسجيلات")}: ${enrollCourse.title_en}` : ""}
        size="lg"
      >
        <div className="space-y-4">
          {enrollCourse?.status === "archived" ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
              Archived courses cannot accept new enrollments.
            </div>
          ) : (
            <form onSubmit={enrollStudent} className="flex flex-wrap gap-2">
              <select required className="input-field flex-1 min-w-[200px]" value={enrollStudentId} onChange={(e) => setEnrollStudentId(e.target.value)}>
                <option value="">Select student to enroll...</option>
                {(enrollData?.students || []).map((st) => <option key={st.id} value={st.id}>{st.full_name} ({st.email})</option>)}
              </select>
              {enrollData && enrollData.classes.length > 0 && (
                <select className="input-field !w-auto" value={enrollClassId} onChange={(e) => setEnrollClassId(e.target.value)}>
                  {enrollData.classes.map((cl) => <option key={cl.id} value={cl.id}>{cl.name}</option>)}
                </select>
              )}
              <button type="submit" className="btn-primary">Enroll Student</button>
            </form>
          )}
          <div className="divide-y divide-[#eef3f0] border border-[#dde5e1] rounded-xl overflow-hidden">
            {(enrollData?.enrollments || []).map((e) => (
              <div key={String(e.id)} className="px-4 py-3 flex items-center justify-between text-xs bg-white">
                <div>
                  <p className="font-bold text-[#0b3d2e]">{String(e.student_name)}</p>
                  <p className="text-[#53665e]">{String(e.class_name)} • {formatDate(String(e.enrolled_at), lang)}</p>
                </div>
                <button type="button" onClick={() => removeEnrollment(Number(e.id))} className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {(enrollData?.enrollments || []).length === 0 && (
              <div className="px-4 py-6 text-center text-xs text-[#53665e]">No students enrolled yet.</div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
