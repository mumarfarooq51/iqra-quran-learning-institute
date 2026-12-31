"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  BookMarked,
  FileText,
  Plus,
  ExternalLink,
  CheckCircle2,
  Layers,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { ActivityFeed } from "@/components/ui/ActivityFeed";
import { CourseManager } from "@/components/portals/CourseManager";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { formatDate, todayIso } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface TeacherData {
  kpis: {
    classesCount: number;
    studentsCount: number;
    pendingGrading: number;
    progressEntries: number;
  };
  classes: Array<Record<string, unknown>>;
  students: Array<{ class_id: number; class_name: string; student_id: number; full_name: string; email: string; country: string | null }>;
  recentProgress: Array<Record<string, unknown>>;
  recentAttendance: Array<Record<string, unknown>>;
  assignments: Array<Record<string, unknown>>;
  submissions: Array<Record<string, unknown>>;
  notifications?: Array<Record<string, unknown>>;
  recentActivities?: Array<Record<string, unknown>>;
}

export function TeacherPortal({ user }: { user: SessionUser }) {
  const { lang, t } = useLanguage();
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<TeacherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Attendance form state
  const [attClassId, setAttClassId] = useState("");
  const [attDate, setAttDate] = useState("");
  const [attMap, setAttMap] = useState<Record<number, "present" | "absent" | "late" | "excused">>({});

  // Progress modal
  const [progOpen, setProgOpen] = useState(false);
  const [progForm, setProgForm] = useState({
    classId: "",
    studentId: "",
    recordDate: "",
    lessonType: "sabaq",
    surahName: "",
    juzNumber: "",
    ayahFrom: "",
    ayahTo: "",
    linesOrPages: "",
    quality: "excellent",
    remarks: "",
  });

  // Assignment modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    classId: "",
    title: "",
    description: "",
    dueDate: "",
    maxMarks: "50",
  });

  useEffect(() => {
    const today = todayIso();
    setAttDate((v) => v || today);
    setProgForm((f) => (f.recordDate ? f : { ...f, recordDate: today }));
    setAssignForm((f) => (f.dueDate ? f : { ...f, dueDate: today }));
  }, []);

  // Grade modal
  const [gradeSub, setGradeSub] = useState<Record<string, unknown> | null>(null);
  const [gradeMarks, setGradeMarks] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/overview");
      if (res.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Unable to load Teacher Portal data.");
        return;
      }
      const json = (await res.json()) as TeacherData;
      setData(json);
      const firstId = json.classes[0] ? String(json.classes[0].id) : "";
      if (firstId) {
        setAttClassId((prev) => prev || firstId);
        setProgForm((f) => (f.classId ? f : { ...f, classId: firstId }));
        setAssignForm((f) => (f.classId ? f : { ...f, classId: firstId }));
      }
    } catch {
      setError("Network error while loading your Teacher Dashboard. Please retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const classStudents = data?.students.filter((s) => String(s.class_id) === attClassId) || [];
  const progStudents = data?.students.filter((s) => String(s.class_id) === progForm.classId) || [];

  const saveAttendance = async () => {
    if (!attClassId || classStudents.length === 0) return;
    const records = classStudents.map((s) => ({
      studentId: s.student_id,
      status: attMap[s.student_id] || "present",
    }));
    const res = await fetch("/api/teacher/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classId: Number(attClassId), date: attDate, records }),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Could not save attendance.", "error");
      return;
    }
    toast(`Saved attendance for ${out.count} students!`, "success");
    load();
  };

  const saveProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/teacher/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...progForm,
        juzNumber: progForm.juzNumber || null,
        ayahFrom: progForm.ayahFrom || null,
        ayahTo: progForm.ayahTo || null,
      }),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Failed to log progress.", "error");
      return;
    }
    toast("Quran progress recorded & synced to Student/Parent portals!", "success");
    setProgOpen(false);
    setProgForm((f) => ({ ...f, surahName: "", ayahFrom: "", ayahTo: "", linesOrPages: "", remarks: "" }));
    load();
  };

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/teacher/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(assignForm),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Failed to create assignment.", "error");
      return;
    }
    toast("Assignment published!", "success");
    setAssignOpen(false);
    setAssignForm((f) => ({ ...f, title: "", description: "" }));
    load();
  };

  const saveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeSub) return;
    const res = await fetch("/api/teacher/assignments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId: gradeSub.id,
        marks: Number(gradeMarks),
        feedback: gradeFeedback,
        status: "graded",
      }),
    });
    if (!res.ok) {
      toast("Could not save grade.", "error");
      return;
    }
    toast("Submission graded!", "success");
    setGradeSub(null);
    load();
  };

  const navItems: PortalNavItem[] = [
    { id: "overview", label: t("overview"), icon: LayoutDashboard },
    { id: "classes", label: t("navClasses"), icon: Users },
    { id: "content", label: lang === "ur" ? "کورس کا مواد" : lang === "ar" ? "محتوى الدورات" : "Course Content", icon: Layers },
    { id: "attendance", label: t("navAttendance"), icon: CalendarCheck },
    { id: "progress", label: t("navQuranProgress"), icon: BookMarked },
    { id: "assignments", label: t("navAssignments"), icon: FileText, badge: data?.kpis.pendingGrading },
  ];

  return (
    <PortalShell
      user={user}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      title={t("brandShort") + " — " + (lang === "ur" ? "استاد پورٹل" : lang === "ar" ? "بوابة المعلم" : "Teacher Portal")}
      subtitle="Manage classes, daily attendance, Sabaq/Sabqi/Manzil & grading"
      headerActions={
        <button type="button" onClick={() => setProgOpen(true)} className="btn-primary !py-1.5 !px-3 !text-xs hidden sm:inline-flex">
          <Plus className="h-3.5 w-3.5" />
          <span>Log Quran Progress</span>
        </button>
      }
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
                <StatCard label={t("navClasses")} value={data.kpis.classesCount} icon={Users} accent="emerald" />
                <StatCard label="Active Students" value={data.kpis.studentsCount} icon={Users} accent="sky" />
                <StatCard label="Pending Grading" value={data.kpis.pendingGrading} icon={FileText} accent="gold" />
                <StatCard label="Progress Entries" value={data.kpis.progressEntries} icon={BookMarked} accent="indigo" />
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="card-elevated p-6 space-y-3">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Assigned Classes</h2>
                  {data.classes.map((cl) => (
                    <div key={String(cl.id)} className="rounded-xl border border-[#e6eeea] bg-[#fafaf7] p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-sm text-[#0b3d2e]">{String(cl.name)}</p>
                        <p className="text-xs text-[#53665e]">{String(cl.schedule_days)} • {String(cl.schedule_time)} • {String(cl.student_count)} students</p>
                      </div>
                      {Boolean(cl.meeting_link) && (
                        <a href={String(cl.meeting_link)} target="_blank" rel="noreferrer" className="btn-outline !py-1.5 !px-3 !text-xs">
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Host</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>

                <div className="card-elevated p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0b3d2e]">Recent Quran Logs</h2>
                    <button type="button" onClick={() => setProgOpen(true)} className="text-xs font-semibold text-[#0f513c] hover:underline cursor-pointer">
                      + New Log
                    </button>
                  </div>
                  {data.recentProgress.slice(0, 5).map((p) => (
                    <div key={String(p.id)} className="rounded-xl border border-[#e6eeea] p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#0b3d2e]">{String(p.student_name)} — {String(p.surah_name)}</p>
                        <p className="text-xs text-[#53665e]">{formatDate(String(p.record_date), lang)} • {String(p.lines_or_pages || "")}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={String(p.lesson_type)} />
                        <StatusBadge status={String(p.quality)} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <ActivityFeed
                activities={data.recentActivities as never}
                notifications={data.notifications as never}
              />
            </>
          )}

          {tab === "classes" && (
            <div className="space-y-5">
              {data.classes.map((cl) => {
                const roster = data.students.filter((s) => s.class_id === cl.id);
                return (
                  <div key={String(cl.id)} className="card-elevated p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-[#0b3d2e]">{String(cl.name)}</h3>
                        <p className="text-xs text-[#53665e]">{String(cl.course_title)} • {String(cl.schedule_days)} at {String(cl.schedule_time)}</p>
                      </div>
                      <StatusBadge status={String(cl.status)} />
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {roster.map((s) => (
                        <div key={s.student_id} className="rounded-xl bg-[#f4f7f5] p-3.5 border border-[#e6eeea]">
                          <p className="font-bold text-sm text-[#0b3d2e]">{s.full_name}</p>
                          <p className="text-xs text-[#53665e] truncate">{s.email}</p>
                          <p className="text-[11px] text-[#0f513c] mt-1">{s.country || "Online"}</p>
                        </div>
                      ))}
                      {roster.length === 0 && <p className="text-xs text-[#53665e]">No active students enrolled.</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "content" && (
            <CourseManager canManageMeta={false} />
          )}

          {tab === "attendance" && (
            <div className="space-y-6">
              <div className="card-elevated p-6 space-y-5">
                <div className="flex flex-wrap items-end gap-4">
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Select Class</label>
                    <select value={attClassId} onChange={(e) => setAttClassId(e.target.value)} className="input-field">
                      {data.classes.map((c) => (
                        <option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">{t("date")}</label>
                    <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="input-field" />
                  </div>
                  <button type="button" onClick={saveAttendance} className="btn-primary">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Save Attendance</span>
                  </button>
                </div>

                <div className="divide-y divide-[#eef3f0] border rounded-xl border-[#dde5e1] overflow-hidden">
                  {classStudents.map((s) => {
                    const current = attMap[s.student_id] || "present";
                    return (
                      <div key={s.student_id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                        <div>
                          <p className="font-bold text-sm text-[#0b3d2e]">{s.full_name}</p>
                          <p className="text-xs text-[#53665e]">{s.email}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(["present", "absent", "late", "excused"] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setAttMap((m) => ({ ...m, [s.student_id]: st }))}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer transition-all ${
                                current === st
                                  ? st === "present"
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : st === "absent"
                                      ? "bg-rose-600 text-white border-rose-600"
                                      : st === "late"
                                        ? "bg-amber-500 text-white border-amber-500"
                                        : "bg-sky-600 text-white border-sky-600"
                                  : "bg-white text-[#53665e] border-[#dde5e1]"
                              }`}
                            >
                              {t(st)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  {classStudents.length === 0 && (
                    <div className="p-6 text-center text-sm text-[#53665e]">No students in this class.</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === "progress" && (
            <div className="card-elevated overflow-hidden">
              <div className="p-5 border-b border-[#dde5e1] flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0b3d2e]">Quran Progress History</h2>
                <button type="button" onClick={() => setProgOpen(true)} className="btn-primary !py-2 !text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Sabaq / Sabqi / Manzil</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                    <tr>
                      <th className="px-5 py-3 text-start">{t("date")}</th>
                      <th className="px-5 py-3 text-start">Student</th>
                      <th className="px-5 py-3 text-start">Type</th>
                      <th className="px-5 py-3 text-start">Surah / Lesson</th>
                      <th className="px-5 py-3 text-start">Quality</th>
                      <th className="px-5 py-3 text-start">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0]">
                    {data.recentProgress.map((p) => (
                      <tr key={String(p.id)}>
                        <td className="px-5 py-3 whitespace-nowrap">{formatDate(String(p.record_date), lang)}</td>
                        <td className="px-5 py-3 font-semibold text-[#0b3d2e]">{String(p.student_name)}</td>
                        <td className="px-5 py-3"><StatusBadge status={String(p.lesson_type)} /></td>
                        <td className="px-5 py-3">{String(p.surah_name)} {p.ayah_from ? `(${p.ayah_from}–${p.ayah_to})` : ""}</td>
                        <td className="px-5 py-3"><StatusBadge status={String(p.quality)} /></td>
                        <td className="px-5 py-3 text-xs text-[#53665e]">{String(p.remarks || "—")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "assignments" && (
            <div className="space-y-6">
              <div className="flex justify-end">
                <button type="button" onClick={() => setAssignOpen(true)} className="btn-primary">
                  <Plus className="h-4 w-4" />
                  <span>New Assignment</span>
                </button>
              </div>

              <div className="card-elevated overflow-hidden">
                <div className="p-5 border-b border-[#dde5e1]">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Student Submissions</h2>
                </div>
                <div className="divide-y divide-[#eef3f0]">
                  {data.submissions.map((s) => (
                    <div key={String(s.id)} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#0b3d2e]">{String(s.student_name)}</span>
                          <span className="text-xs text-[#53665e]">• {String(s.assignment_title)}</span>
                          <StatusBadge status={String(s.status)} />
                        </div>
                        <p className="text-xs text-[#42554d] bg-[#f4f7f5] rounded-lg p-2.5">{String(s.content)}</p>
                        {s.marks !== null && s.marks !== undefined && (
                          <p className="text-xs font-semibold text-[#0f513c]">
                            Grade: {String(s.marks)}/{String(s.max_marks)} {s.feedback ? `— ${String(s.feedback)}` : ""}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setGradeSub(s);
                          setGradeMarks(String(s.marks ?? ""));
                          setGradeFeedback(String(s.feedback ?? ""));
                        }}
                        className="btn-outline !py-2 shrink-0"
                      >
                        {s.status === "graded" ? "Edit Grade" : "Grade Work"}
                      </button>
                    </div>
                  ))}
                  {data.submissions.length === 0 && (
                    <div className="p-6 text-center text-sm text-[#53665e]">No submissions yet.</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Log Quran Progress Modal */}
      <Modal open={progOpen} onClose={() => setProgOpen(false)} title="Record Quran Progress (Sabaq / Sabqi / Manzil)" size="lg">
        <form onSubmit={saveProgress} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Class *</label>
              <select
                required
                className="input-field"
                value={progForm.classId}
                onChange={(e) => setProgForm({ ...progForm, classId: e.target.value, studentId: "" })}
              >
                {data?.classes.map((c) => (
                  <option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Student *</label>
              <select
                required
                className="input-field"
                value={progForm.studentId}
                onChange={(e) => setProgForm({ ...progForm, studentId: e.target.value })}
              >
                <option value="">Select student...</option>
                {progStudents.map((s) => (
                  <option key={s.student_id} value={s.student_id}>{s.full_name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Lesson Type *</label>
              <select className="input-field" value={progForm.lessonType} onChange={(e) => setProgForm({ ...progForm, lessonType: e.target.value })}>
                <option value="sabaq">Sabaq (New)</option>
                <option value="sabqi">Sabqi (Recent)</option>
                <option value="manzil">Manzil (Revision)</option>
                <option value="nazra">Nazra</option>
                <option value="tajweed">Tajweed</option>
                <option value="qaida">Noorani Qaida</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Date *</label>
              <input type="date" required className="input-field" value={progForm.recordDate} onChange={(e) => setProgForm({ ...progForm, recordDate: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Quality *</label>
              <select className="input-field" value={progForm.quality} onChange={(e) => setProgForm({ ...progForm, quality: e.target.value })}>
                <option value="excellent">Excellent</option>
                <option value="good">Good</option>
                <option value="needs_practice">Needs Practice</option>
                <option value="repeat">Repeat</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Surah / Lesson Name *</label>
              <input required className="input-field" placeholder="e.g. Surah Al-Mulk" value={progForm.surahName} onChange={(e) => setProgForm({ ...progForm, surahName: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Lines / Pages</label>
              <input className="input-field" placeholder="e.g. 12 lines or 1.5 pages" value={progForm.linesOrPages} onChange={(e) => setProgForm({ ...progForm, linesOrPages: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Juz (1–30)</label>
              <input type="number" min={1} max={30} className="input-field" value={progForm.juzNumber} onChange={(e) => setProgForm({ ...progForm, juzNumber: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Ayah From</label>
              <input type="number" min={1} max={286} className="input-field" value={progForm.ayahFrom} onChange={(e) => setProgForm({ ...progForm, ayahFrom: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Ayah To</label>
              <input type="number" min={1} max={286} className="input-field" value={progForm.ayahTo} onChange={(e) => setProgForm({ ...progForm, ayahTo: e.target.value })} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Teacher Remarks</label>
            <textarea rows={3} className="input-field" value={progForm.remarks} onChange={(e) => setProgForm({ ...progForm, remarks: e.target.value })} placeholder="Constructive recitation notes visible to Student & Parent..." />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setProgOpen(false)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Save Progress Log</button>
          </div>
        </form>
      </Modal>

      {/* Create Assignment Modal */}
      <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title="Create Class Assignment">
        <form onSubmit={createAssignment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Class *</label>
            <select required className="input-field" value={assignForm.classId} onChange={(e) => setAssignForm({ ...assignForm, classId: e.target.value })}>
              {data?.classes.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Title *</label>
            <input required className="input-field" value={assignForm.title} onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Instructions *</label>
            <textarea required rows={3} className="input-field" value={assignForm.description} onChange={(e) => setAssignForm({ ...assignForm, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Due Date *</label>
              <input type="date" required className="input-field" value={assignForm.dueDate} onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Max Marks</label>
              <input type="number" min={1} className="input-field" value={assignForm.maxMarks} onChange={(e) => setAssignForm({ ...assignForm, maxMarks: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAssignOpen(false)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Publish Assignment</button>
          </div>
        </form>
      </Modal>

      {/* Grade Submission Modal */}
      <Modal open={Boolean(gradeSub)} onClose={() => setGradeSub(null)} title={`Grade: ${String(gradeSub?.student_name || "")}`}>
        <form onSubmit={saveGrade} className="space-y-4">
          <div className="rounded-xl bg-[#f4f7f5] p-3 text-xs text-[#42554d]">
            {String(gradeSub?.content || "")}
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">
              Marks (out of {String(gradeSub?.max_marks || 100)}) *
            </label>
            <input type="number" required min={0} max={Number(gradeSub?.max_marks || 500)} className="input-field" value={gradeMarks} onChange={(e) => setGradeMarks(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Feedback</label>
            <textarea rows={3} className="input-field" value={gradeFeedback} onChange={(e) => setGradeFeedback(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGradeSub(null)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Save Grade</button>
          </div>
        </form>
      </Modal>
    </PortalShell>
  );
}
