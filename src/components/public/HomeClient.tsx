"use client";

import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  Users,
  ShieldCheck,
  Wallet,
  Crown,
  ArrowRight,
  Clock,
  Calendar,
  Sparkles,
  CheckCircle2,
  Megaphone,
  Award,
  Globe2,
  UserCheck,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { useLanguage } from "@/lib/i18n/context";
import { formatCurrency, formatDate, pickLang } from "@/lib/utils";
import type { Course, InstitutionSettings, SessionUser } from "@/types";

interface TeacherCard {
  id: number;
  full_name: string;
  bio: string | null;
  specialization: string | null;
  country: string | null;
  avatar_initials: string;
}

interface AnnouncementCard {
  id: number;
  title_en: string;
  title_ur: string;
  title_ar: string;
  body_en: string;
  body_ur: string;
  body_ar: string;
  is_pinned: number;
  created_at: string;
}

export function HomeClient({
  user,
  settings,
  courses,
  teachers,
  announcements,
  stats,
}: {
  user: SessionUser | null;
  settings: InstitutionSettings;
  courses: Course[];
  teachers: TeacherCard[];
  announcements: AnnouncementCard[];
  stats: { studentCount: number; teacherCount: number; courseCount: number };
}) {
  const { lang, t, dir } = useLanguage();

  const portals = [
    {
      icon: GraduationCap,
      title: lang === "ur" ? "طالب علم پورٹل" : lang === "ar" ? "بوابة الطالب" : "Student Portal",
      desc:
        lang === "ur"
          ? "کورسز، روزانہ سبق/سبقی/منزل ٹریکر، حاضری، اسائنمنٹس اور اسناد۔"
          : lang === "ar"
            ? "الدورات، سجل السبَق والسبقي والمنزل، الحضور، الواجبات والشهادات."
            : "Courses, live Sabaq/Sabqi/Manzil tracker, attendance, assignments, fees & certificates.",
      accent: "bg-[#e7f3ee] text-[#0f513c]",
    },
    {
      icon: BookOpen,
      title: lang === "ur" ? "استاد / معلم پورٹل" : lang === "ar" ? "بوابة المعلم" : "Teacher Portal",
      desc:
        lang === "ur"
          ? "کلاس روم مینجمنٹ، روزانہ حاضری، قرآن پیش رفت اور اسائنمنٹ گریڈنگ۔"
          : lang === "ar"
            ? "إدارة الفصول، تسجيل الحضور، تقييم الحفظ، والواجبات."
            : "Class rosters, daily attendance marking, Quran progress logging & assignment grading.",
      accent: "bg-[#faf3e1] text-[#8a6510]",
    },
    {
      icon: Users,
      title: lang === "ur" ? "والدین پورٹل" : lang === "ar" ? "بوابة ولي الأمر" : "Parent Portal",
      desc:
        lang === "ur"
          ? "اپنے تمام بچوں کی پیش رفت، حاضری، فیس رسیدیں اور اساتذہ سے براہ راست رابطہ۔"
          : lang === "ar"
            ? "متابعة جميع الأبناء، الحضور، الفواتير، والتواصل المباشر مع المعلمين."
            : "Monitor multiple linked children, Quran milestones, attendance, receipts & teacher notes.",
      accent: "bg-sky-50 text-sky-700",
    },
    {
      icon: Wallet,
      title: lang === "ur" ? "اکاؤنٹنٹ پورٹل" : lang === "ar" ? "بوابة المحاسب" : "Accountant Portal",
      desc:
        lang === "ur"
          ? "فیس انوائسز، ادائیگیاں، پرنٹ ایبل رسیدیں، اخراجات اور مالی رپورٹس۔"
          : lang === "ar"
            ? "الفواتير، المدفوعات، الإيصالات، المصروفات والتقارير المالية."
            : "Invoices, payment collection, printable receipts, expense ledger, charts & CSV export.",
      accent: "bg-indigo-50 text-indigo-700",
    },
    {
      icon: ShieldCheck,
      title: lang === "ur" ? "ایڈمن ڈیش بورڈ" : lang === "ar" ? "لوحة المدير" : "Admin Dashboard",
      desc:
        lang === "ur"
          ? "داخلے، طلباء و اساتذہ کا انتظام، کورسز، کلاسز اور اعلانات۔"
          : lang === "ar"
            ? "القبول والتسجيل، إدارة المستخدمين، البرامج والفصول والإعلانات."
            : "Admissions approval, user & parent linking, course/batch setup & announcements.",
      accent: "bg-teal-50 text-teal-700",
    },
    {
      icon: Crown,
      title: lang === "ur" ? "سپر ایڈمن ڈیش بورڈ" : lang === "ar" ? "لوحة المدير العام" : "Super Admin Dashboard",
      desc:
        lang === "ur"
          ? "مکمل نظام کا کنٹرول، آڈٹ لاگز، ادارہ جاتی ترتیبات اور ڈیٹا بیس بیک اپ۔"
          : lang === "ar"
            ? "تحكم كامل بالنظام، سجل التدقيق، الإعدادات والنسخ الاحتياطي."
            : "Full platform governance, RBAC controls, audit trail, trilingual settings & DB backup.",
      accent: "bg-amber-50 text-amber-800",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader user={user} />

      {/* HERO SECTION */}
      <section className="islamic-pattern text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-[#c9972c]/40 px-4 py-1.5 text-xs font-semibold text-[#f3d27a]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t("heroBadge")}</span>
              </div>

              <p className="font-quranic text-2xl sm:text-3xl text-[#e2b955] leading-relaxed">
                ﴿ اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ ﴾
              </p>

              <h1 className={lang === "ur" ? "text-2xl sm:text-4xl font-bold tracking-tight" : "text-3xl sm:text-5xl font-bold leading-[1.2] tracking-tight"}>
                {t("heroTitle")}
              </h1>

              <p className="text-base sm:text-lg text-white/80 max-w-2xl leading-relaxed">
                {t("heroSubtitle")}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link href="/admissions" className="btn-gold !px-6 !py-3 text-sm sm:text-base">
                  <span>{t("applyNow")}</span>
                  <ArrowRight className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
                </Link>
                <Link
                  href="/courses"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 px-6 py-3 text-sm sm:text-base font-semibold text-white transition-colors"
                >
                  <BookOpen className="h-4 w-4 text-[#e2b955]" />
                  <span>{t("exploreCourses")}</span>
                </Link>
                <Link
                  href="/login"
                  className="text-sm font-semibold text-[#f3d27a] hover:underline px-2 py-2"
                >
                  {t("navLogin")} →
                </Link>
              </div>
            </div>

            {/* Right visual showcase card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-[#c9972c]/35 p-6 sm:p-7 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-white/15 pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#e2b955] font-semibold">
                      {settings.academic_term}
                    </p>
                    <h2 className="text-lg font-bold text-white mt-0.5">
                      {t("brandShort")} — Live LMS
                    </h2>
                  </div>
                  <div className="h-11 w-11 rounded-xl bg-[#c9972c]/20 border border-[#c9972c]/40 flex items-center justify-center">
                    <Globe2 className="h-5 w-5 text-[#f3d27a]" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="rounded-xl bg-[#0b3d2e]/70 border border-white/10 p-4">
                    <p className="text-2xl font-bold text-[#f3d27a]">{stats.courseCount}+</p>
                    <p className="text-xs text-white/75 mt-1">{t("statCourses")}</p>
                  </div>
                  <div className="rounded-xl bg-[#0b3d2e]/70 border border-white/10 p-4">
                    <p className="text-2xl font-bold text-[#f3d27a]">{stats.teacherCount}+</p>
                    <p className="text-xs text-white/75 mt-1">{t("statTeachers")}</p>
                  </div>
                  <div className="rounded-xl bg-[#0b3d2e]/70 border border-white/10 p-4">
                    <p className="text-2xl font-bold text-[#f3d27a]">6</p>
                    <p className="text-xs text-white/75 mt-1">Web Portals</p>
                  </div>
                  <div className="rounded-xl bg-[#0b3d2e]/70 border border-white/10 p-4">
                    <p className="text-2xl font-bold text-[#f3d27a]">3</p>
                    <p className="text-xs text-white/75 mt-1">EN • اردو • عربي</p>
                  </div>
                </div>

                <ul className="space-y-2.5 text-sm text-white/85 pt-1">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#e2b955] shrink-0" />
                    <span>Real-time Sabaq, Sabqi & Manzil tracking</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#e2b955] shrink-0" />
                    <span>100% browser-based — desktop, tablet & mobile</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#e2b955] shrink-0" />
                    <span>Centralized database with role-based security</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TRUST STATS BAR */}
      <section className="bg-white border-b border-[#dde5e1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-xl bg-[#e7f3ee] text-[#0f513c]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-[#0b3d2e]">{stats.studentCount * 45}+</p>
              <p className="text-xs text-[#53665e]">{t("statStudents")}</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-xl bg-[#faf3e1] text-[#8a6510]">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-[#0b3d2e]">{stats.teacherCount}+</p>
              <p className="text-xs text-[#53665e]">{t("statTeachers")}</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-xl bg-[#e7f3ee] text-[#0f513c]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-[#0b3d2e]">{stats.courseCount}</p>
              <p className="text-xs text-[#53665e]">{t("statCourses")}</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-xl bg-[#faf3e1] text-[#8a6510]">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-[#0b3d2e]">99%</p>
              <p className="text-xs text-[#53665e]">{t("statSatisfaction")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED COURSES */}
      <section className="py-16 sm:py-20 islamic-pattern-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#c9972c]">
                {t("brandShort")}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0b3d2e] mt-1">
                {t("featuredPrograms")}
              </h2>
              <p className="text-sm sm:text-base text-[#53665e] mt-2">
                {t("featuredProgramsSub")}
              </p>
            </div>
            <Link href="/courses" className="btn-outline shrink-0">
              <span>{t("viewAll")}</span>
              <ArrowRight className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.slice(0, 6).map((course) => (
              <div
                key={course.id}
                className="card-elevated p-6 flex flex-col hover:border-[#0f513c]/40 hover:shadow-lg transition-all group"
              >
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide bg-[#e7f3ee] text-[#0b3d2e]">
                    {course.category.replace("_", " ")}
                  </span>
                  <span className="text-xs font-semibold text-[#53665e]">{course.code}</span>
                </div>
                <h3 className="text-lg font-bold text-[#0b3d2e] group-hover:text-[#0f513c] transition-colors">
                  {pickLang(lang, {
                    en: course.title_en,
                    ur: course.title_ur,
                    ar: course.title_ar,
                  })}
                </h3>
                <p className="text-sm text-[#53665e] mt-2.5 flex-1 leading-relaxed line-clamp-3">
                  {pickLang(lang, {
                    en: course.description_en,
                    ur: course.description_ur,
                    ar: course.description_ar,
                  })}
                </p>
                <div className="mt-5 pt-4 border-t border-[#eef3f0] flex items-center justify-between text-xs text-[#53665e]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#c9972c]" />
                    {course.duration_months} {t("months")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#0f513c]" />
                    {course.sessions_per_week} {t("sessionsPerWeek")}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <span className="text-lg font-bold text-[#0b3d2e]">
                      {formatCurrency(course.monthly_fee, settings.currency_symbol)}
                    </span>
                    <span className="text-xs text-[#53665e] ms-1">{t("perMonth")}</span>
                  </div>
                  <Link
                    href={`/admissions?courseId=${course.id}`}
                    className="text-sm font-semibold text-[#0f513c] hover:text-[#c9972c] transition-colors"
                  >
                    {t("applyNow")} →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SIX CONNECTED PORTALS */}
      <section className="py-16 sm:py-20 bg-white border-y border-[#dde5e1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0b3d2e]">
              {t("whyChooseTitle")}
            </h2>
            <p className="text-sm sm:text-base text-[#53665e] mt-2">
              {t("whyChooseSub")}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {portals.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="rounded-2xl border border-[#dde5e1] p-6 hover:border-[#c9972c]/60 transition-colors bg-[#fafaf7]"
                >
                  <div className={`h-11 w-11 rounded-xl flex items-center justify-center mb-4 ${p.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0b3d2e]">{p.title}</h3>
                  <p className="text-sm text-[#53665e] mt-2 leading-relaxed">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SABAQ / SABQI / MANZIL METHODOLOGY */}
      <section className="py-16 sm:py-20 islamic-pattern-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="font-quranic text-xl text-[#c9972c]">وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0b3d2e] mt-1">
              {t("methodologyTitle")}
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { step: "01", title: t("sabaqTitle"), desc: t("sabaqDesc"), color: "bg-[#0b3d2e] text-[#f3d27a]" },
              { step: "02", title: t("sabqiTitle"), desc: t("sabqiDesc"), color: "bg-[#c9972c] text-[#0b3d2e]" },
              { step: "03", title: t("manzilTitle"), desc: t("manzilDesc"), color: "bg-[#166a4f] text-white" },
            ].map((item) => (
              <div key={item.step} className="card-elevated p-7 relative overflow-hidden">
                <div className={`inline-flex px-3 py-1 rounded-lg text-xs font-bold mb-4 ${item.color}`}>
                  {item.step}
                </div>
                <h3 className="text-lg font-bold text-[#0b3d2e]">{item.title}</h3>
                <p className="text-sm text-[#53665e] mt-2.5 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FACULTY & ANNOUNCEMENTS */}
      <section className="py-16 bg-white border-t border-[#dde5e1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-[#0b3d2e]">{t("meetFaculty")}</h2>
                <p className="text-sm text-[#53665e] mt-1">{t("meetFacultySub")}</p>
              </div>
              <Link href="/faculty" className="text-sm font-semibold text-[#0f513c] hover:underline shrink-0">
                {t("viewAll")}
              </Link>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              {teachers.slice(0, 3).map((tch) => (
                <div key={tch.id} className="rounded-2xl border border-[#dde5e1] p-5 bg-[#fafaf7] text-center">
                  <div className="mx-auto h-14 w-14 rounded-full bg-[#0b3d2e] text-[#f3d27a] font-bold text-lg flex items-center justify-center ring-4 ring-[#e7f3ee]">
                    {tch.avatar_initials}
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-[#0b3d2e]">{tch.full_name}</h3>
                  <p className="text-xs font-medium text-[#c9972c] mt-0.5 line-clamp-2">
                    {tch.specialization || "Certified Quran Teacher"}
                  </p>
                  <p className="text-xs text-[#53665e] mt-2">{tch.country || "Global Online"}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <h2 className="text-2xl font-bold text-[#0b3d2e] flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-[#c9972c]" />
              <span>{t("announcementsTitle")}</span>
            </h2>
            <div className="space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-xl border border-[#dde5e1] bg-[#fafaf7] p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#53665e]">
                    <span className="font-semibold text-[#0f513c]">
                      {a.is_pinned ? "Pinned Notice" : "Update"}
                    </span>
                    <span>{formatDate(a.created_at, lang)}</span>
                  </div>
                  <h3 className="font-bold text-sm text-[#0b3d2e] mt-1">
                    {pickLang(lang, { en: a.title_en, ur: a.title_ur, ar: a.title_ar })}
                  </h3>
                  <p className="text-xs text-[#53665e] mt-1 leading-relaxed">
                    {pickLang(lang, { en: a.body_en, ur: a.body_ur, ar: a.body_ar })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 bg-[#f4f7f5]">
        <div className="max-w-5xl mx-auto rounded-3xl islamic-pattern text-white p-8 sm:p-12 text-center shadow-xl border border-[#c9972c]/30">
          <h2 className="text-2xl sm:text-3xl font-bold">{t("ctaBannerTitle")}</h2>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl mx-auto mt-3">
            {t("ctaBannerSub")}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <Link href="/admissions" className="btn-gold !px-7 !py-3">
              {t("applyNow")}
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              {t("navContact")}
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter settings={settings} />
    </div>
  );
}
