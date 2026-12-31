"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  BookOpen,
  BookMarked,
  CalendarCheck,
  FileText,
  Calendar,
  Wallet,
  Award,
  ExternalLink,
  Megaphone,
  Send,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { ActivityFeed } from "@/components/ui/ActivityFeed";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, formatDate, pickLang } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface StudentData {
  settings: { currency_symbol: string; academic_term: string };
  kpis: {
    activeCourses: number;
    attendanceRate: number;
    progressEntries: number;
    pendingBalance: number;
    certificatesCount: number;
  };
  enrollments: Array<Record<string, unknown>>;
  attendance: Array<Record<string, unknown>>;
  progress: Array<Record<string, unknown>>;
  assignments: Array<Record<string, unknown>>;
  invoices: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
  certificates: Array<Record<string, unknown>>;
  announcements: Array<Record<string, unknown>>;
  notifications?: Array<Record<string, unknown>>;
  recentActivities?: Array<Record<string, unknown>>;
  studyMaterials?: Array<Record<string, unknown>>;
}

export function StudentPortal({ user }: { user: SessionUser }) {
  const { lang, t } = useLanguage();
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitModal, setSubmitModal] = useState<Record<string, unknown> | null>(null);
  const [submissionText, setSubmissionText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/overview");
      if (res.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Unable to load your Student Portal data.");
        return;
      }
      setData(await res.json());
    } catch {
      setError("Network error while loading your dashboard. Please retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitModal) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/student/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId: submitModal.id,
          content: submissionText,
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        toast(out.error || "Could not submit.", "error");
        return;
      }
      toast("Assignment submitted successfully!", "success");
      setSubmitModal(null);
      setSubmissionText("");
      load();
    } finally {
      setSubmitting(false);
    }
  };

  const navItems: PortalNavItem[] = [
    { id: "overview", label: t("overview"), icon: LayoutDashboard },
    { id: "courses", label: t("navMyCourses"), icon: BookOpen },
    { id: "progress", label: t("navQuranProgress"), icon: BookMarked },
    { id: "attendance", label: t("navAttendance"), icon: CalendarCheck },
    { id: "assignments", label: t("navAssignments"), icon: FileText, badge: data?.assignments.filter((a) => !a.submission_id).length },
    { id: "schedule", label: t("navSchedule"), icon: Calendar },
    { id: "fees", label: t("navFees"), icon: Wallet },
    { id: "certificates", label: t("navCertificates"), icon: Award },
  ];

  const sym = data?.settings.currency_symbol || "$";

  return (
    <PortalShell
      user={user}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      title={
        t("brandShort") +
        " — " +
        (user.role === "librarian"
          ? lang === "ur"
            ? "لائبریرین پورٹل"
            : lang === "ar"
              ? "بوابة أمين المكتبة"
              : "Librarian Portal"
          : lang === "ur"
            ? "طالب علم پورٹل"
            : lang === "ar"
              ? "بوابة الطالب"
              : "Student Portal")
      }
      subtitle={data?.settings.academic_term || "Active Academic Term"}
    >
      {error ? (
        <div className="card-elevated p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={load} className="btn-primary !py-2 !text-xs">Retry</button>
            <a href="/login?expired=1" className="btn-outline !py-2 !text-xs">Sign In Again</a>
          </div>
        </div>
      ) : loading || !data ? (
        <div className="py-16 text-center text-sm text-[#53665e]">{t("loading")}</div>
      ) : (
        <div className="space-y-6">
          {tab === "overview" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard label={t("navMyCourses")} value={data.kpis.activeCourses} icon={BookOpen} accent="emerald" />
                <StatCard label={t("navAttendance")} value={`${data.kpis.attendanceRate}%`} sublabel={`${data.attendance.length} sessions logged`} icon={CalendarCheck} accent="sky" />
                <StatCard label={t("navQuranProgress")} value={data.kpis.progressEntries} sublabel="Sabaq / Sabqi / Manzil" icon={BookMarked} accent="gold" />
                <StatCard label={t("navFees")} value={formatCurrency(data.kpis.pendingBalance, sym)} sublabel={data.kpis.pendingBalance === 0 ? "All clear" : "Balance due"} icon={Wallet} accent={data.kpis.pendingBalance > 0 ? "rose" : "emerald"} />
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 card-elevated p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-[#0b3d2e]">Recent Quran Progress</h2>
                    <button type="button" onClick={() => setTab("progress")} className="text-xs font-semibold text-[#0f513c] hover:underline cursor-pointer">
                      {t("viewAll")}
                    </button>
                  </div>
                  <div className="space-y-3">
                    {data.progress.slice(0, 4).map((p) => (
                      <div key={String(p.id)} className="rounded-xl border border-[#e6eeea] bg-[#fafaf7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={String(p.lesson_type)} />
                            <span className="font-bold text-sm text-[#0b3d2e]">{String(p.surah_name)}</span>
                          </div>
                          <p className="text-xs text-[#53665e] mt-1">
                            {p.ayah_from ? `Ayah ${p.ayah_from}–${p.ayah_to}` : ""} {p.lines_or_pages ? `• ${p.lines_or_pages}` : ""} • {formatDate(String(p.record_date), lang)}
                          </p>
                          {Boolean(p.remarks) && <p className="text-xs text-[#42554d] mt-1 italic">“{String(p.remarks)}”</p>}
                        </div>
                        <StatusBadge status={String(p.quality)} />
                      </div>
                    ))}
                    {data.progress.length === 0 && <p className="text-sm text-[#53665e]">{t("noData")}</p>}
                  </div>
                </div>

                <div className="lg:col-span-5 card-elevated p-6">
                  <h2 className="text-base font-bold text-[#0b3d2e] flex items-center gap-2 mb-4">
                    <Megaphone className="h-4 w-4 text-[#c9972c]" />
                    <span>{t("announcementsTitle")}</span>
                  </h2>
                  <div className="space-y-3">
                    {data.announcements.map((a) => (
                      <div key={String(a.id)} className="rounded-xl border border-[#e6eeea] p-3.5 bg-[#fafaf7]">
                        <p className="text-xs font-bold text-[#0b3d2e]">
                          {pickLang(lang, {
                            en: String(a.title_en),
                            ur: String(a.title_ur),
                            ar: String(a.title_ar),
                          })}
                        </p>
                        <p className="text-xs text-[#53665e] mt-1">
                          {pickLang(lang, {
                            en: String(a.body_en),
                            ur: String(a.body_ur),
                            ar: String(a.body_ar),
                          })}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <ActivityFeed
                activities={data.recentActivities as never}
                notifications={data.notifications as never}
              />
            </>
          )}

          {tab === "courses" && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-5">
                {data.enrollments.map((en) => (
                  <div key={String(en.id)} className="card-elevated p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-[#e7f3ee] text-[#0b3d2e]">
                        {String(en.code)}
                      </span>
                      <StatusBadge status={String(en.status)} />
                    </div>
                    <h3 className="text-lg font-bold text-[#0b3d2e]">
                      {pickLang(lang, {
                        en: String(en.title_en),
                        ur: String(en.title_ur),
                        ar: String(en.title_ar),
                      })}
                    </h3>
                    <p className="text-sm text-[#53665e]">{String(en.class_name)}</p>
                    <div className="text-xs text-[#42554d] space-y-1 pt-2 border-t border-[#eef3f0]">
                      <p><strong>Instructor:</strong> {String(en.teacher_name || "Assigned soon")}</p>
                      <p><strong>Schedule:</strong> {String(en.schedule_days)} • {String(en.schedule_time)} ({String(en.timezone)})</p>
                      <p><strong>Enrolled:</strong> {formatDate(String(en.enrolled_at), lang)}</p>
                    </div>
                    {Boolean(en.meeting_link) && (
                      <a
                        href={String(en.meeting_link)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-primary !py-2 !text-xs w-full sm:w-auto"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Join Live Classroom</span>
                      </a>
                    )}
                  </div>
                ))}
                {data.enrollments.length === 0 && (
                  <div className="card-elevated p-8 text-center text-sm text-[#53665e] md:col-span-2">
                    You are not enrolled in any active courses yet. Contact administration to be assigned to a class batch.
                  </div>
                )}
              </div>

              {(data.studyMaterials || []).length > 0 && (
                <div className="space-y-4">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Course Study Materials & Lessons</h2>
                  {(data.studyMaterials || []).map((sec) => (
                    <div key={String(sec.id)} className="card-elevated overflow-hidden">
                      <div className="bg-[#e7f3ee] px-5 py-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-bold uppercase text-[#0f513c]">{String(sec.course_title)}</p>
                          <h3 className="text-sm font-bold text-[#0b3d2e]">{String(sec.title)}</h3>
                        </div>
                      </div>
                      <div className="divide-y divide-[#eef3f0]">
                        {((sec.lessons as Array<Record<string, unknown>>) || []).map((les) => (
                          <div key={String(les.id)} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                              <p className="font-semibold text-[#0b3d2e]">{String(les.title)}</p>
                              <p className="text-[#53665e] capitalize">
                                {String(les.lesson_type)} {les.duration_minutes ? `• ${String(les.duration_minutes)} min` : ""}
                              </p>
                              {Boolean(les.content_text) && <p className="text-[#42554d] mt-0.5">{String(les.content_text)}</p>}
                            </div>
                            {Boolean(les.resource_url) && (
                              <a href={String(les.resource_url)} target="_blank" rel="noreferrer" className="btn-outline !py-1 !px-2.5 !text-xs">
                                <ExternalLink className="h-3 w-3" /> Open Resource
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "progress" && (
            <div className="card-elevated overflow-hidden">
              <div className="p-5 border-b border-[#dde5e1]">
                <h2 className="text-base font-bold text-[#0b3d2e]">Quran Progress Log (Sabaq / Sabqi / Manzil)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                    <tr>
                      <th className="px-5 py-3 text-start">{t("date")}</th>
                      <th className="px-5 py-3 text-start">Type</th>
                      <th className="px-5 py-3 text-start">Surah / Lesson</th>
                      <th className="px-5 py-3 text-start">Range / Length</th>
                      <th className="px-5 py-3 text-start">Quality</th>
                      <th className="px-5 py-3 text-start">Teacher Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0]">
                    {data.progress.map((p) => (
                      <tr key={String(p.id)} className="hover:bg-[#fafaf7]">
                        <td className="px-5 py-3 whitespace-nowrap">{formatDate(String(p.record_date), lang)}</td>
                        <td className="px-5 py-3"><StatusBadge status={String(p.lesson_type)} /></td>
                        <td className="px-5 py-3 font-semibold text-[#0b3d2e]">{String(p.surah_name)}{p.juz_number ? ` (Juz ${p.juz_number})` : ""}</td>
                        <td className="px-5 py-3 text-xs text-[#53665e]">
                          {p.ayah_from ? `Ayah ${p.ayah_from}–${p.ayah_to}` : "—"} {p.lines_or_pages ? `(${p.lines_or_pages})` : ""}
                        </td>
                        <td className="px-5 py-3"><StatusBadge status={String(p.quality)} /></td>
                        <td className="px-5 py-3 text-xs text-[#42554d] max-w-xs">{String(p.remarks || "—")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "attendance" && (
            <div className="card-elevated overflow-hidden">
              <div className="p-5 border-b border-[#dde5e1] flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0b3d2e]">Attendance History</h2>
                <span className="text-sm font-bold text-[#0f513c]">{data.kpis.attendanceRate}% Overall</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                    <tr>
                      <th className="px-5 py-3 text-start">{t("date")}</th>
                      <th className="px-5 py-3 text-start">Class</th>
                      <th className="px-5 py-3 text-start">{t("status")}</th>
                      <th className="px-5 py-3 text-start">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0]">
                    {data.attendance.map((a) => (
                      <tr key={String(a.id)}>
                        <td className="px-5 py-3">{formatDate(String(a.date), lang)}</td>
                        <td className="px-5 py-3 font-medium">{String(a.class_name)}</td>
                        <td className="px-5 py-3"><StatusBadge status={String(a.status)} /></td>
                        <td className="px-5 py-3 text-xs text-[#53665e]">{String(a.remarks || "—")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "assignments" && (
            <div className="space-y-4">
              {data.assignments.map((a) => (
                <div key={String(a.id)} className="card-elevated p-6 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#e7f3ee] text-[#0b3d2e]">{String(a.class_name)}</span>
                      <span className="text-xs text-[#53665e]">Due: {formatDate(String(a.due_date), lang)}</span>
                      {a.submission_status ? (
                        <StatusBadge status={String(a.submission_status)} />
                      ) : (
                        <StatusBadge status="pending" label="Not Submitted" />
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[#0b3d2e]">{String(a.title)}</h3>
                    <p className="text-sm text-[#53665e]">{String(a.description)}</p>
                    {Boolean(a.submission_content) && (
                      <div className="rounded-xl bg-[#f4f7f5] p-3 text-xs text-[#42554d] mt-2">
                        <strong>Your submission:</strong> {String(a.submission_content)}
                        {a.marks !== null && a.marks !== undefined && (
                          <div className="mt-1.5 font-bold text-[#0b3d2e]">
                            Score: {String(a.marks)} / {String(a.max_marks)}
                            {Boolean(a.feedback) && <span className="font-normal text-[#53665e] ms-2">— {String(a.feedback)}</span>}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {user.role === "student" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitModal(a);
                        setSubmissionText(String(a.submission_content || ""));
                      }}
                      className="btn-primary !py-2 shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{a.submission_id ? "Update Submission" : "Submit Work"}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === "schedule" && (
            <div className="grid md:grid-cols-2 gap-4">
              {data.enrollments.map((en) => (
                <div key={String(en.id)} className="card-elevated p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold text-[#c9972c] uppercase">{String(en.schedule_days)}</p>
                    <h3 className="font-bold text-[#0b3d2e] mt-0.5">{String(en.class_name)}</h3>
                    <p className="text-xs text-[#53665e] mt-1">{String(en.teacher_name)} • {String(en.room_label)}</p>
                  </div>
                  <div className="text-end">
                    <p className="text-sm font-bold text-[#0f513c]">{String(en.schedule_time)}</p>
                    <p className="text-[11px] text-[#53665e]">{String(en.timezone)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "fees" && (
            <div className="space-y-6">
              <div className="card-elevated overflow-hidden">
                <div className="p-5 border-b border-[#dde5e1]">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Tuition Invoices</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                      <tr>
                        <th className="px-5 py-3 text-start">Invoice #</th>
                        <th className="px-5 py-3 text-start">Month</th>
                        <th className="px-5 py-3 text-start">Course</th>
                        <th className="px-5 py-3 text-start">Total</th>
                        <th className="px-5 py-3 text-start">Paid</th>
                        <th className="px-5 py-3 text-start">Due Date</th>
                        <th className="px-5 py-3 text-start">{t("status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0]">
                      {data.invoices.map((i) => (
                        <tr key={String(i.id)}>
                          <td className="px-5 py-3 font-mono font-semibold text-[#0b3d2e]">{String(i.invoice_number)}</td>
                          <td className="px-5 py-3">{String(i.billing_month)}</td>
                          <td className="px-5 py-3">{String(i.course_title || "Tuition")}</td>
                          <td className="px-5 py-3 font-semibold">{formatCurrency(Number(i.total_amount), sym)}</td>
                          <td className="px-5 py-3 text-emerald-700 font-semibold">{formatCurrency(Number(i.paid_amount), sym)}</td>
                          <td className="px-5 py-3 text-xs">{formatDate(String(i.due_date), lang)}</td>
                          <td className="px-5 py-3"><StatusBadge status={String(i.status)} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "certificates" && (
            <div className="grid md:grid-cols-2 gap-5">
              {data.certificates.map((cert) => (
                <div key={String(cert.id)} className="card-elevated p-7 border-2 border-[#c9972c]/40 bg-[#fffdf8] text-center space-y-2">
                  <Award className="h-10 w-10 text-[#c9972c] mx-auto" />
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#0f513c]">
                    {t("brandName")}
                  </p>
                  <h3 className="text-lg font-bold text-[#0b3d2e]">{String(cert.title)}</h3>
                  <p className="text-sm text-[#53665e]">Awarded to <strong>{user.fullName}</strong></p>
                  <p className="text-xs font-semibold text-[#8a6510]">Grade: {String(cert.grade)}</p>
                  <p className="text-xs text-[#53665e] pt-2">
                    Certificate #{String(cert.certificate_no)} • Issued {formatDate(String(cert.issue_date), lang)}
                  </p>
                </div>
              ))}
              {data.certificates.length === 0 && (
                <div className="card-elevated p-8 text-center text-sm text-[#53665e] md:col-span-2">
                  No certificates issued yet. Keep progressing in your Quran program!
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(submitModal)}
        onClose={() => setSubmitModal(null)}
        title={`Submit Assignment: ${String(submitModal?.title || "")}`}
      >
        <form onSubmit={handleSubmission} className="space-y-4">
          <p className="text-xs text-[#53665e]">{String(submitModal?.description || "")}</p>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1.5">
              Your Work / Reflection / Practice Note *
            </label>
            <textarea
              required
              rows={5}
              value={submissionText}
              onChange={(e) => setSubmissionText(e.target.value)}
              className="input-field"
              placeholder="Write your completed assignment or recitation reflection here..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSubmitModal(null)} className="btn-outline">
              {t("cancel")}
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? "Submitting..." : t("submit")}
            </button>
          </div>
        </form>
      </Modal>
    </PortalShell>
  );
}
