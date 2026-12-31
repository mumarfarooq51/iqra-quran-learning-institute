"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, Calendar, CheckCircle2, Search, User, BookOpen } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { useLanguage } from "@/lib/i18n/context";
import { formatCurrency, pickLang } from "@/lib/utils";
import type { Course, InstitutionSettings, SessionUser } from "@/types";

const CATEGORY_LABELS: Record<string, { en: string; ur: string; ar: string }> = {
  all: { en: "All Programs", ur: "تمام پروگرامز", ar: "جميع البرامج" },
  qaida: { en: "Qaida", ur: "نورانی قاعدہ", ar: "القاعدة" },
  nazra: { en: "Nazra", ur: "ناظرہ", ar: "التلاوة" },
  hifz: { en: "Hifz", ur: "حفظ القرآن", ar: "التحفيظ" },
  tajweed: { en: "Tajweed", ur: "تجوید", ar: "التجويد" },
  arabic: { en: "Arabic", ur: "عربی", ar: "العربية" },
  tafseer: { en: "Tafseer", ur: "تفسیر", ar: "التفسير" },
  islamic_studies: { en: "Islamic Studies", ur: "اسلامیات", ar: "الدراسات الإسلامية" },
};

export function CoursesClient({
  user,
  settings,
  courses,
}: {
  user: SessionUser | null;
  settings: InstitutionSettings;
  courses: Course[];
}) {
  const { lang, t } = useLanguage();
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");

  const filtered = courses.filter((c) => {
    const matchCat = cat === "all" || c.category === cat;
    const text = `${c.title_en} ${c.title_ur} ${c.title_ar} ${c.code} ${c.category}`.toLowerCase();
    const matchQ = !query.trim() || text.includes(query.toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader user={user} />

      <section className="islamic-pattern text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#e2b955]">
            {t("brandShort")}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">{t("featuredPrograms")}</h1>
          <p className="text-white/80 max-w-2xl mt-2">{t("featuredProgramsSub")}</p>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {Object.entries(CATEGORY_LABELS).map(([c, labels]) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  cat === c
                    ? "bg-[#0f513c] text-white"
                    : "bg-white border border-[#dde5e1] text-[#53665e] hover:border-[#0f513c]"
                }`}
              >
                {labels[lang]}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-72">
            <Search className="h-4 w-4 text-[#53665e] absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("search")}
              className="input-field !ps-9"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((course) => {
            let syllabus: string[] = [];
            try {
              syllabus = JSON.parse(course.syllabus_json || "[]");
            } catch {
              syllabus = [];
            }
            return (
              <div key={course.id} className="card-elevated overflow-hidden flex flex-col">
                {course.thumbnail_url && (
                  <img
                    src={course.thumbnail_url}
                    alt={course.title_en}
                    className="w-full h-44 object-cover border-b border-[#eef3f0]"
                  />
                )}
                <div className="p-7 flex flex-col flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-[#e7f3ee] text-[#0b3d2e]">
                      {course.category}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize bg-[#faf3e1] text-[#8a6510]">
                      {course.level.replace("_", " ")}
                    </span>
                    {Boolean(course.is_free) && (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                        {lang === "ur" ? "مفت" : lang === "ar" ? "مجاني" : "FREE"}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-[#53665e]">{course.code}</span>
                </div>

                <h2 className="text-xl font-bold text-[#0b3d2e]">
                  {pickLang(lang, {
                    en: course.title_en,
                    ur: course.title_ur,
                    ar: course.title_ar,
                  })}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#0f513c] font-medium mt-1.5">
                  {course.department && <span>{course.department}</span>}
                  {course.teacher_name && (
                    <span className="inline-flex items-center gap-1 text-[#53665e]">
                      <User className="h-3.5 w-3.5" /> {course.teacher_name}
                    </span>
                  )}
                  {Boolean(course.lesson_count) && (
                    <span className="inline-flex items-center gap-1 text-[#53665e]">
                      <BookOpen className="h-3.5 w-3.5" /> {course.lesson_count} {lang === "ur" ? "اسباق" : lang === "ar" ? "دروس" : "lessons"}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#53665e] mt-2.5 leading-relaxed">
                  {pickLang(lang, {
                    en: course.description_en,
                    ur: course.description_ur,
                    ar: course.description_ar,
                  })}
                </p>

                {syllabus.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#eef3f0]">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#0f513c] mb-2.5">
                      {lang === "ur" ? "نصاب کی جھلکیاں" : lang === "ar" ? "أبرز محاور المنهج" : "Curriculum Highlights"}
                    </p>
                    <ul className="space-y-1.5 text-sm text-[#42554d]">
                      {syllabus.map((s) => (
                        <li key={s} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-[#c9972c] shrink-0 mt-0.5" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-auto pt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#eef3f0]">
                  <div className="flex items-center gap-4 text-xs text-[#53665e]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-[#c9972c]" />
                      {course.duration_label || `${course.duration_months} ${t("months")}`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-[#0f513c]" />
                      {course.sessions_per_week} {t("sessionsPerWeek")}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div>
                      {course.is_free ? (
                        <span className="text-xl font-bold text-sky-700">
                          {lang === "ur" ? "مفت" : lang === "ar" ? "مجاني" : "Free"}
                        </span>
                      ) : (
                        <>
                          <span className="text-xl font-bold text-[#0b3d2e]">
                            {formatCurrency(course.monthly_fee, settings.currency_symbol)}
                          </span>
                          <span className="text-xs text-[#53665e] ms-1">{t("perMonth")}</span>
                        </>
                      )}
                    </div>
                    <Link href={`/admissions?courseId=${course.id}`} className="btn-primary !py-2">
                      {t("applyNow")}
                    </Link>
                  </div>
                </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <PublicFooter settings={settings} />
    </div>
  );
}
