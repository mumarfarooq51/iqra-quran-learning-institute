"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  ClipboardCheck,
  Users,
  BookOpen,
  Megaphone,
  Mail,
  Settings,
  ShieldAlert,
  Database,
  Plus,
  Download,
  Trash2,
  UserCheck,
  UserX,
  Ban,
  History,
  MessageCircle,
  KeyRound,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, formatDate } from "@/lib/utils";
import { CourseManager } from "@/components/portals/CourseManager";
import { SecurityGovernancePanel } from "@/components/portals/SecurityGovernancePanel";
import { WhatsAppPanel } from "@/components/portals/WhatsAppPanel";
import type { InstitutionSettings, SessionUser } from "@/types";

interface AdminData {
  settings: InstitutionSettings;
  kpis: {
    totalStudents: number;
    totalTeachers: number;
    totalParents: number;
    totalCourses: number;
    totalClasses: number;
    pendingAdmissions: number;
    openInquiries: number;
    attendanceRate: number;
    billedRevenue: number;
    collectedRevenue: number;
  };
  roleDistribution: Array<{ role: string; count: number }>;
  users: Array<Record<string, unknown>>;
  parentLinks: Array<Record<string, unknown>>;
  courses: Array<Record<string, unknown>>;
  classes: Array<Record<string, unknown>>;
  admissions: Array<Record<string, unknown>>;
  announcements: Array<Record<string, unknown>>;
  inquiries: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
}

export function AdminPortal({
  user,
  isSuperAdmin = false,
}: {
  user: SessionUser;
  isSuperAdmin?: boolean;
}) {
  const { lang, t } = useLanguage();
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [linkParentId, setLinkParentId] = useState("");
  const [linkStudentId, setLinkStudentId] = useState("");
  const [enrollStudentId, setEnrollStudentId] = useState("");
  const [enrollClassId, setEnrollClassId] = useState("");
  const [tableCounts, setTableCounts] = useState<Array<{ table: string; count: number }>>([]);
  const [databaseStatus, setDatabaseStatus] = useState<{ mode: string; isPersistentRemote: boolean } | null>(null);
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});
  const isDepartmentHead = user.role === "department_head";
  const canManageUsers = user.role === "admin" || user.role === "super_admin";

  // Modals
  const [userOpen, setUserOpen] = useState(false);
  const [userForm, setUserForm] = useState({
    fullName: "",
    email: "",
    password: "Password@123",
    role: "student",
    phone: "",
    country: "",
    specialization: "",
  });

  const [courseOpen, setCourseOpen] = useState(false);
  const [courseForm, setCourseForm] = useState({
    code: "",
    titleEn: "",
    titleUr: "",
    titleAr: "",
    descriptionEn: "",
    category: "nazra",
    level: "beginner",
    durationMonths: "6",
    sessionsPerWeek: "5",
    monthlyFee: "50",
  });

  const [classOpen, setClassOpen] = useState(false);
  const [classForm, setClassForm] = useState({
    courseId: "",
    teacherId: "",
    name: "",
    scheduleDays: "Mon–Fri",
    scheduleTime: "06:00 PM",
    timezone: "PKT",
    meetingLink: "",
  });

  const [annOpen, setAnnOpen] = useState(false);
  const [annForm, setAnnForm] = useState({
    titleEn: "",
    bodyEn: "",
    audience: "all",
    isPinned: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, sRes] = await Promise.all([
        fetch("/api/admin/overview"),
        isSuperAdmin ? fetch("/api/super-admin/settings") : Promise.resolve(null),
      ]);
      if (res.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Unable to load Admin Dashboard data.");
        return;
      }
      const json = (await res.json()) as AdminData;
      setData(json);
      setSettingsForm(json.settings as unknown as Record<string, string>);
      if (sRes && sRes.ok) {
        const sJson = await sRes.json();
        setTableCounts(sJson.tableCounts || []);
        setDatabaseStatus(sJson.databaseStatus || null);
      }
    } catch {
      setError("Network error while loading dashboard data. Please retry.");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const [admissionFilter, setAdmissionFilter] = useState<"ALL" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "INFO_REQUESTED">("PENDING_REVIEW");

  const decideAdmission = async (
    id: number,
    status: "APPROVED" | "REJECTED" | "INFO_REQUESTED" | "CREATE_ACCOUNT"
  ) => {
    const res = await fetch("/api/admin/admissions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Failed to update application.", "error");
      return;
    }
    if (status === "CREATE_ACCOUNT") {
      if (out.temporaryPassword) {
        window.alert(
          `Student account created!\n\nEmail: ${out.email}\nTemporary Password (shown once): ${out.temporaryPassword}\nStatus: ${out.accountStatus}\n\nShare this securely with the student and advise them to change it.`
        );
      }
      toast(out.note || `Student account linked (${out.email}).`, "success");
    } else {
      toast(`Admission status updated to ${status.replace("_", " ")}.`, "success");
    }
    load();
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userForm),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Could not create user.", "error");
      return;
    }
    toast("Account created successfully!", "success");
    setUserOpen(false);
    setUserForm({ fullName: "", email: "", password: "Password@123", role: "student", phone: "", country: "", specialization: "" });
    load();
  };

  const toggleActive = async (userId: number, currentActive: boolean) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_active", userId, isActive: !currentActive }),
    });
    if (res.ok) {
      toast("Account status updated.", "success");
      load();
    } else {
      const out = await res.json();
      toast(out.error || "Action blocked.", "error");
    }
  };

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "course", ...courseForm }),
    });
    if (!res.ok) {
      toast("Could not create course.", "error");
      return;
    }
    toast("Course published to catalog!", "success");
    setCourseOpen(false);
    load();
  };

  const createClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "class", ...classForm }),
    });
    if (!res.ok) {
      toast("Could not create class.", "error");
      return;
    }
    toast("Class batch created!", "success");
    setClassOpen(false);
    load();
  };

  const publishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(annForm),
    });
    if (!res.ok) {
      toast("Failed to publish announcement.", "error");
      return;
    }
    toast("Announcement published!", "success");
    setAnnOpen(false);
    setAnnForm({ titleEn: "", bodyEn: "", audience: "all", isPinned: false });
    load();
  };

  const deleteAnnouncement = async (id: number) => {
    await fetch(`/api/admin/announcements?id=${id}`, { method: "DELETE" });
    toast("Announcement deleted.", "info");
    load();
  };

  const updateInquiryStatus = async (inquiryId: number, status: string) => {
    await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inquiryId, status }),
    });
    toast("Inquiry updated.", "success");
    load();
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/super-admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settingsForm),
    });
    if (!res.ok) {
      toast("Failed to save settings.", "error");
      return;
    }
    toast(
      lang === "ur"
        ? "ادارے کی ترتیبات اور کرنسی محفوظ ہو گئیں!"
        : lang === "ar"
          ? "تم حفظ إعدادات المعهد والعملة!"
          : "Institution settings & course currency saved globally!",
      "success"
    );
    load();
  };

  const sym = data?.settings.currency_symbol || "$";

  const pendingRegsCount = (data?.users || []).filter((u) => u.account_status === "PENDING_APPROVAL").length;

  const navItems: PortalNavItem[] = [
    { id: "overview", label: t("overview"), icon: LayoutDashboard },
    ...(isSuperAdmin
      ? [
          { id: "reg_pending", label: "Pending Registrations", icon: UserCheck, badge: pendingRegsCount },
          { id: "reg_approved", label: "Approved Users", icon: Users },
          { id: "reg_rejected", label: "Rejected Registrations", icon: UserX },
          { id: "reg_suspended", label: "Suspended Accounts", icon: Ban },
        ]
      : []),
    { id: "admissions", label: t("navAdmissionsMgr"), icon: ClipboardCheck, badge: data?.kpis.pendingAdmissions },
    { id: "users", label: t("navUsers"), icon: Users },
    { id: "courses", label: t("navCoursesMgr"), icon: BookOpen },
    { id: "announcements", label: t("navAnnouncements"), icon: Megaphone },
    { id: "inquiries", label: t("navInquiries"), icon: Mail, badge: data?.kpis.openInquiries },
    ...(isSuperAdmin
      ? [
          { id: "wa_logs", label: "WhatsApp Logs", icon: MessageCircle },
          { id: "wa_settings", label: "WhatsApp Settings", icon: Settings },
          { id: "approval_history", label: "Approval History", icon: History },
          { id: "security_2fa", label: "Security & 2FA", icon: KeyRound },
          { id: "audit", label: t("navAuditLogs"), icon: ShieldAlert },
          { id: "settings", label: t("navSettings"), icon: Settings },
          { id: "backup", label: t("navBackup"), icon: Database },
        ]
      : []),
  ];

  const teachersList = (data?.users || []).filter((u) => u.role === "teacher");

  return (
    <PortalShell
      user={user}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      title={
        t("brandShort") +
        " — " +
        (isSuperAdmin
          ? lang === "ur"
            ? "سپر ایڈمن ڈیش بورڈ"
            : lang === "ar"
              ? "لوحة المدير العام"
              : "Super Admin Dashboard"
          : isDepartmentHead
            ? lang === "ur"
              ? "شعبہ جات سربراہ ڈیش بورڈ"
              : lang === "ar"
                ? "لوحة رئيس القسم"
                : "Department Head Dashboard"
            : lang === "ur"
              ? "ایڈمن ڈیش بورڈ"
              : lang === "ar"
                ? "لوحة المدير"
                : "Admin Dashboard")
      }
      subtitle={
        isSuperAdmin
          ? "Executive governance, RBAC, audit logs & institution configuration"
          : isDepartmentHead
            ? "Academic oversight, courses, curriculum, admissions review & announcements"
            : "Admissions, users, academic batches & announcements"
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
          {isSuperAdmin && tab !== "backup" && databaseStatus && !databaseStatus.isPersistentRemote && databaseStatus.mode === "vercel_tmp_ephemeral" && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 text-amber-950 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold flex items-center gap-2">
                    <Database className="h-4 w-4 text-amber-700 shrink-0" />
                    Database Persistence Warning — Ephemeral Vercel /tmp Mode Active
                  </p>
                  <p className="text-xs leading-relaxed text-amber-900">
                    Newly created Student, Teacher, Parent, and other accounts will NOT persist across Vercel serverless instances until a remote database is connected.
                    Add <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">TURSO_DATABASE_URL</code>,{" "}
                    <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">TURSO_AUTH_TOKEN</code>, and{" "}
                    <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">AUTH_SECRET</code> in Vercel Project Settings → Environment Variables, then click <strong>Redeploy</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("backup")}
                  className="btn-outline !py-1.5 !px-3 !text-xs shrink-0 !border-amber-400 !text-amber-950 hover:!bg-amber-100"
                >
                  View DB Health
                </button>
              </div>
            </div>
          )}

          {tab === "overview" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard label="Students" value={data.kpis.totalStudents} sublabel={`${data.kpis.totalParents} linked parents`} icon={Users} accent="emerald" />
                <StatCard label="Teachers" value={data.kpis.totalTeachers} sublabel={`${data.kpis.totalClasses} active batches`} icon={BookOpen} accent="gold" />
                <StatCard label="Pending Admissions" value={data.kpis.pendingAdmissions} sublabel={`${data.kpis.openInquiries} open inquiries`} icon={ClipboardCheck} accent={data.kpis.pendingAdmissions > 0 ? "rose" : "sky"} />
                <StatCard label="Revenue Collected" value={formatCurrency(data.kpis.collectedRevenue, sym)} sublabel={`Attendance rate: ${data.kpis.attendanceRate}%`} icon={LayoutDashboard} accent="indigo" />
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 card-elevated p-6">
                  <h2 className="text-base font-bold text-[#0b3d2e] mb-4">Platform Users by Role</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.roleDistribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e6eeea" />
                        <XAxis dataKey="role" fontSize={11} />
                        <YAxis allowDecimals={false} fontSize={12} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#0f513c" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 card-elevated p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0b3d2e]">Pending Admission Queue</h2>
                    <button type="button" onClick={() => setTab("admissions")} className="text-xs font-semibold text-[#0f513c] hover:underline cursor-pointer">
                      {t("viewAll")}
                    </button>
                  </div>
                  {data.admissions
                    .filter((a) => a.status === "PENDING_REVIEW" || a.status === "pending")
                    .slice(0, 4)
                    .map((a) => (
                      <div key={String(a.id)} className="rounded-xl border border-[#e6eeea] bg-[#fafaf7] p-3.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#0b3d2e] truncate">{String(a.student_name)}</p>
                          <p className="text-xs text-[#53665e] truncate">{String(a.course_title || "General")} • {String(a.country || "Online")}</p>
                        </div>
                        <button type="button" onClick={() => decideAdmission(Number(a.id), "APPROVED")} className="btn-primary !py-1 !px-2.5 !text-xs shrink-0">
                          {t("approve")}
                        </button>
                      </div>
                    ))}
                  {data.kpis.pendingAdmissions === 0 && (
                    <p className="text-sm text-[#53665e] py-4">All applications have been reviewed.</p>
                  )}
                </div>
              </div>
            </>
          )}

          {isSuperAdmin && tab === "reg_pending" && (
            <SecurityGovernancePanel mode="pending" currentUserId={user.id} onChanged={load} />
          )}
          {isSuperAdmin && tab === "reg_approved" && (
            <SecurityGovernancePanel mode="approved" currentUserId={user.id} onChanged={load} />
          )}
          {isSuperAdmin && tab === "reg_rejected" && (
            <SecurityGovernancePanel mode="rejected" currentUserId={user.id} onChanged={load} />
          )}
          {isSuperAdmin && tab === "reg_suspended" && (
            <SecurityGovernancePanel mode="suspended" currentUserId={user.id} onChanged={load} />
          )}
          {isSuperAdmin && tab === "approval_history" && (
            <SecurityGovernancePanel mode="history" currentUserId={user.id} onChanged={load} />
          )}
          {isSuperAdmin && tab === "security_2fa" && (
            <SecurityGovernancePanel mode="2fa" currentUserId={user.id} onChanged={load} />
          )}
          {isSuperAdmin && tab === "wa_logs" && <WhatsAppPanel view="logs" />}
          {isSuperAdmin && tab === "wa_settings" && <WhatsAppPanel view="settings" />}

          {tab === "admissions" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {([
                  ["PENDING_REVIEW", "Pending Admissions"],
                  ["APPROVED", "Approved Admissions"],
                  ["REJECTED", "Rejected Admissions"],
                  ["INFO_REQUESTED", "Info Requested"],
                  ["ALL", "All Applications"],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAdmissionFilter(key)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      admissionFilter === key
                        ? "bg-[#0f513c] text-white"
                        : "bg-white border border-[#dde5e1] text-[#53665e]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="card-elevated overflow-hidden">
                <div className="p-5 border-b border-[#dde5e1]">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Admission Application Management</h2>
                  <p className="text-xs text-[#53665e] mt-0.5">Admission approval and portal user account creation are separate processes for security compliance.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                      <tr>
                        <th className="px-4 py-3 text-start">App #</th>
                        <th className="px-4 py-3 text-start">Student & Father</th>
                        <th className="px-4 py-3 text-start">Contact / WhatsApp</th>
                        <th className="px-4 py-3 text-start">Course / Dept</th>
                        <th className="px-4 py-3 text-start">Docs</th>
                        <th className="px-4 py-3 text-start">{t("status")}</th>
                        <th className="px-4 py-3 text-end">{t("actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0]">
                      {data.admissions
                        .filter((a) => admissionFilter === "ALL" || String(a.status).toUpperCase() === admissionFilter || (admissionFilter === "PENDING_REVIEW" && a.status === "pending"))
                        .map((a) => {
                          const st = String(a.status).toUpperCase();
                          const isPending = st === "PENDING_REVIEW" || st === "PENDING";
                          return (
                            <tr key={String(a.id)}>
                              <td className="px-4 py-3 font-mono text-xs font-semibold">{String(a.application_no)}</td>
                              <td className="px-4 py-3 font-bold text-[#0b3d2e]">
                                {String(a.student_name)}
                                <span className="block text-xs font-normal text-[#53665e]">
                                  Father: {String(a.father_name || a.parent_name || "—")}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-xs">
                                <div>{String(a.phone)}</div>
                                {Boolean(a.whatsapp_number) && <div className="text-emerald-700 font-mono">WA: {String(a.whatsapp_number)}</div>}
                                {Boolean(a.email) && <div className="text-[#53665e]">{String(a.email)}</div>}
                              </td>
                              <td className="px-4 py-3 text-xs font-medium">
                                <div>{String(a.course_title || "—")}</div>
                                <div className="text-[#53665e]">{String(a.department || "")}</div>
                              </td>
                              <td className="px-4 py-3 text-xs space-x-2">
                                {Boolean(a.photo_url) && <a href={String(a.photo_url)} target="_blank" rel="noreferrer" className="text-[#0f513c] underline">Photo</a>}
                                {Boolean(a.documents_url) && <a href={String(a.documents_url)} target="_blank" rel="noreferrer" className="text-[#c9972c] underline">Doc</a>}
                                {!a.photo_url && !a.documents_url && <span className="text-[#53665e]">—</span>}
                              </td>
                              <td className="px-4 py-3">
                                <StatusBadge
                                  status={st === "APPROVED" ? "approved" : st === "REJECTED" ? "rejected" : "pending"}
                                  label={st.replace("_", " ")}
                                />
                              </td>
                              <td className="px-4 py-3 text-end whitespace-nowrap">
                                <div className="inline-flex gap-1.5 flex-wrap justify-end">
                                  {(isPending || st === "INFO_REQUESTED") && (
                                    <>
                                      <button type="button" onClick={() => decideAdmission(Number(a.id), "APPROVED")} className="btn-primary !py-1 !px-2.5 !text-xs">
                                        {t("approve")}
                                      </button>
                                      <button type="button" onClick={() => decideAdmission(Number(a.id), "INFO_REQUESTED")} className="btn-outline !py-1 !px-2 !text-xs">
                                        Need Info
                                      </button>
                                      <button type="button" onClick={() => decideAdmission(Number(a.id), "REJECTED")} className="btn-outline !py-1 !px-2.5 !text-xs !text-rose-700">
                                        {t("reject")}
                                      </button>
                                    </>
                                  )}
                                  {canManageUsers && st === "APPROVED" && !a.linked_user_id && (
                                    <button type="button" onClick={() => decideAdmission(Number(a.id), "CREATE_ACCOUNT")} className="btn-gold !py-1 !px-2.5 !text-xs">
                                      Create/Link Account
                                    </button>
                                  )}
                                  {Boolean(a.linked_user_id) && (
                                    <span className="text-[11px] font-bold text-emerald-700 px-2 py-1">Account Linked ✓</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "users" && (
            <div className="space-y-4">
              {canManageUsers ? (
                <>
                  <div className="grid lg:grid-cols-2 gap-4">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!linkParentId || !linkStudentId) return;
                        const res = await fetch("/api/admin/users", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "link_parent", parentId: Number(linkParentId), studentId: Number(linkStudentId) }),
                        });
                        if (res.ok) {
                          toast("Parent linked to student!", "success");
                          setLinkParentId("");
                          setLinkStudentId("");
                          load();
                        } else {
                          toast("Could not link parent.", "error");
                        }
                      }}
                      className="card-elevated p-4 flex flex-wrap items-end gap-2"
                    >
                      <div className="flex-1 min-w-[130px]">
                        <label className="block text-[11px] font-bold text-[#0b3d2e] mb-1">Link Parent</label>
                        <select required className="input-field !py-1.5 !text-xs" value={linkParentId} onChange={(e) => setLinkParentId(e.target.value)}>
                          <option value="">Select parent...</option>
                          {data.users.filter((u) => u.role === "parent").map((p) => (
                            <option key={String(p.id)} value={String(p.id)}>{String(p.full_name)}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex-1 min-w-[130px]">
                        <label className="block text-[11px] font-bold text-[#0b3d2e] mb-1">To Student</label>
                        <select required className="input-field !py-1.5 !text-xs" value={linkStudentId} onChange={(e) => setLinkStudentId(e.target.value)}>
                          <option value="">Select student...</option>
                          {data.users.filter((u) => u.role === "student").map((s) => (
                            <option key={String(s.id)} value={String(s.id)}>{String(s.full_name)}</option>
                          ))}
                        </select>
                      </div>
                      <button type="submit" className="btn-outline !py-1.5 !px-3 !text-xs">Link Child</button>
                    </form>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!enrollStudentId || !enrollClassId) return;
                        const res = await fetch("/api/admin/users", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "enroll_student", studentId: Number(enrollStudentId), classId: Number(enrollClassId) }),
                        });
                        if (res.ok) {
                          toast("Student assigned to class!", "success");
                          setEnrollStudentId("");
                          setEnrollClassId("");
                          load();
                        } else {
                          toast("Could not enroll student.", "error");
                        }
                      }}
                      className="card-elevated p-4 flex flex-wrap items-end gap-2"
                    >
                      <div className="flex-1 min-w-[130px]">
                        <label className="block text-[11px] font-bold text-[#0b3d2e] mb-1">Assign Student</label>
                        <select required className="input-field !py-1.5 !text-xs" value={enrollStudentId} onChange={(e) => setEnrollStudentId(e.target.value)}>
                          <option value="">Select student...</option>
                          {data.users.filter((u) => u.role === "student").map((s) => (
                            <option key={String(s.id)} value={String(s.id)}>{String(s.full_name)}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex-1 min-w-[130px]">
                        <label className="block text-[11px] font-bold text-[#0b3d2e] mb-1">To Class Batch</label>
                        <select required className="input-field !py-1.5 !text-xs" value={enrollClassId} onChange={(e) => setEnrollClassId(e.target.value)}>
                          <option value="">Select class...</option>
                          {data.classes.map((c) => (
                            <option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>
                          ))}
                        </select>
                      </div>
                      <button type="submit" className="btn-outline !py-1.5 !px-3 !text-xs">Enroll</button>
                    </form>
                  </div>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setUserOpen(true)} className="btn-primary !py-2 !text-xs">
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add User Account</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-[#dde5e1] bg-[#f4f7f5] px-4 py-3 text-xs text-[#42554d]">
                  Academic Directory (read-only view). Account creation and status changes are managed by Admin / Super Admin.
                </div>
              )}
              <div className="card-elevated overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                      <tr>
                        <th className="px-4 py-3 text-start">Name</th>
                        <th className="px-4 py-3 text-start">Email</th>
                        <th className="px-4 py-3 text-start">Role</th>
                        <th className="px-4 py-3 text-start">Country</th>
                        <th className="px-4 py-3 text-start">{t("status")}</th>
                        {canManageUsers && <th className="px-4 py-3 text-end">{t("actions")}</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0]">
                      {data.users.map((u) => (
                        <tr key={String(u.id)}>
                          <td className="px-4 py-3 font-bold text-[#0b3d2e]">{String(u.full_name)}</td>
                          <td className="px-4 py-3 text-xs">{String(u.email)}</td>
                          <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#e7f3ee] text-[#0b3d2e] capitalize">{String(u.role).replace("_", " ")}</span></td>
                          <td className="px-4 py-3 text-xs">{String(u.country || "—")}</td>
                          <td className="px-4 py-3"><StatusBadge status={u.is_active ? "active" : "inactive"} /></td>
                          {canManageUsers && (
                            <td className="px-4 py-3 text-end">
                              {Number(u.id) !== user.id && (
                                <button
                                  type="button"
                                  onClick={() => toggleActive(Number(u.id), Boolean(u.is_active))}
                                  className="btn-outline !py-1 !px-2.5 !text-xs"
                                >
                                  {u.is_active ? "Deactivate" : "Activate"}
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "courses" && (
            <div className="space-y-6">
              <CourseManager currencySymbol={sym} canManageMeta={true} onChanged={load} />

              <div className="card-elevated overflow-hidden">
                <div className="p-5 border-b border-[#dde5e1] flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#0b3d2e]">
                    {lang === "ur" ? "فعال کلاس بیچز" : lang === "ar" ? "الفصول الدراسية النشطة" : "Active Class Batches"}
                  </h2>
                  <button type="button" onClick={() => setClassOpen(true)} className="btn-outline !py-1.5 !px-3 !text-xs">
                    <Plus className="h-3.5 w-3.5" />
                    <span>{lang === "ur" ? "نیا بیچ" : lang === "ar" ? "فصل جديد" : "New Class Batch"}</span>
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                      <tr>
                        <th className="px-4 py-3 text-start">Class Name</th>
                        <th className="px-4 py-3 text-start">Course</th>
                        <th className="px-4 py-3 text-start">Teacher</th>
                        <th className="px-4 py-3 text-start">Schedule</th>
                        <th className="px-4 py-3 text-start">Students</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0]">
                      {data.classes.map((cl) => (
                        <tr key={String(cl.id)}>
                          <td className="px-4 py-3 font-bold text-[#0b3d2e]">{String(cl.name)}</td>
                          <td className="px-4 py-3 text-xs">{String(cl.course_title)}</td>
                          <td className="px-4 py-3 text-xs">{String(cl.teacher_name || "Unassigned")}</td>
                          <td className="px-4 py-3 text-xs">{String(cl.schedule_days)} • {String(cl.schedule_time)}</td>
                          <td className="px-4 py-3 font-semibold">{String(cl.enrolled_count)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "announcements" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button type="button" onClick={() => setAnnOpen(true)} className="btn-primary !py-2 !text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Publish Announcement</span>
                </button>
              </div>
              <div className="space-y-3">
                {data.announcements.map((a) => (
                  <div key={String(a.id)} className="card-elevated p-5 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded-full bg-[#e7f3ee] text-[#0b3d2e] font-bold uppercase">{String(a.audience)}</span>
                        <span className="text-[#53665e]">{formatDate(String(a.created_at), lang)}</span>
                      </div>
                      <h3 className="font-bold text-[#0b3d2e] mt-1">{String(a.title_en)}</h3>
                      <p className="text-xs text-[#53665e] mt-1">{String(a.body_en)}</p>
                    </div>
                    <button type="button" onClick={() => deleteAnnouncement(Number(a.id))} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "inquiries" && (
            <div className="space-y-3">
              {data.inquiries.map((inq) => (
                <div key={String(inq.id)} className="card-elevated p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#0b3d2e]">{String(inq.name)}</span>
                      <span className="text-xs text-[#53665e]">({String(inq.email)})</span>
                      <StatusBadge status={String(inq.status)} />
                    </div>
                    <p className="text-xs font-semibold text-[#0f513c]">{String(inq.subject)}</p>
                    <p className="text-xs text-[#42554d]">{String(inq.message)}</p>
                  </div>
                  <select
                    value={String(inq.status)}
                    onChange={(e) => updateInquiryStatus(Number(inq.id), e.target.value)}
                    className="input-field !w-auto !py-1.5 !text-xs shrink-0"
                  >
                    <option value="new">New</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          {isSuperAdmin && tab === "audit" && (
            <div className="card-elevated overflow-hidden">
              <div className="p-5 border-b border-[#dde5e1]">
                <h2 className="text-base font-bold text-[#0b3d2e]">Security & Institutional Audit Log</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#f4f7f5] uppercase text-[#53665e]">
                    <tr>
                      <th className="px-4 py-3 text-start">Timestamp</th>
                      <th className="px-4 py-3 text-start">Actor</th>
                      <th className="px-4 py-3 text-start">Action</th>
                      <th className="px-4 py-3 text-start">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0]">
                    {data.auditLogs.map((l) => (
                      <tr key={String(l.id)}>
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-[#53665e]">{String(l.created_at)}</td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-[#0b3d2e]">{String(l.user_email || "public")}</span>
                          <span className="block text-[10px] text-[#53665e] uppercase">{String(l.user_role)}</span>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-[#0f513c]">{String(l.action)}</td>
                        <td className="px-4 py-3 text-[#42554d]">{String(l.details)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {isSuperAdmin && tab === "settings" && (
            <form onSubmit={saveSettings} className="card-elevated p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#0b3d2e]">Global Institution Settings</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Institute Name (English)</label>
                  <input className="input-field" value={settingsForm.institute_name_en || ""} onChange={(e) => setSettingsForm({ ...settingsForm, institute_name_en: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Institute Name (Urdu)</label>
                  <input dir="rtl" className="input-field" value={settingsForm.institute_name_ur || ""} onChange={(e) => setSettingsForm({ ...settingsForm, institute_name_ur: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Institute Name (Arabic)</label>
                  <input dir="rtl" className="input-field" value={settingsForm.institute_name_ar || ""} onChange={(e) => setSettingsForm({ ...settingsForm, institute_name_ar: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Academic Term</label>
                  <input className="input-field" value={settingsForm.academic_term || ""} onChange={(e) => setSettingsForm({ ...settingsForm, academic_term: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Contact Email</label>
                  <input className="input-field" value={settingsForm.contact_email || ""} onChange={(e) => setSettingsForm({ ...settingsForm, contact_email: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Contact Phone / WhatsApp</label>
                  <input className="input-field" value={settingsForm.contact_phone || ""} onChange={(e) => setSettingsForm({ ...settingsForm, contact_phone: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">
                    {lang === "ur" ? "کورس فیس کرنسی" : lang === "ar" ? "عملة رسوم الدورات" : "Course Fee Currency"}
                  </label>
                  <select
                    className="input-field"
                    value={settingsForm.currency || "USD"}
                    onChange={(e) => {
                      const code = e.target.value;
                      const symbolMap: Record<string, string> = {
                        USD: "$",
                        PKR: "Rs",
                        SAR: "SAR",
                        AED: "AED",
                        GBP: "£",
                        EUR: "€",
                        CAD: "C$",
                        AUD: "A$",
                        INR: "₹",
                        QAR: "QR",
                        KWD: "KD",
                        MYR: "RM",
                      };
                      setSettingsForm({
                        ...settingsForm,
                        currency: code,
                        currency_symbol: symbolMap[code] || code,
                      });
                    }}
                  >
                    <option value="USD">USD — US Dollar ($)</option>
                    <option value="PKR">PKR — Pakistani Rupee (Rs)</option>
                    <option value="SAR">SAR — Saudi Riyal (SAR)</option>
                    <option value="AED">AED — UAE Dirham (AED)</option>
                    <option value="GBP">GBP — British Pound (£)</option>
                    <option value="EUR">EUR — Euro (€)</option>
                    <option value="CAD">CAD — Canadian Dollar (C$)</option>
                    <option value="AUD">AUD — Australian Dollar (A$)</option>
                    <option value="INR">INR — Indian Rupee (₹)</option>
                    <option value="QAR">QAR — Qatari Riyal (QR)</option>
                    <option value="KWD">KWD — Kuwaiti Dinar (KD)</option>
                    <option value="MYR">MYR — Malaysian Ringgit (RM)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">
                    {lang === "ur" ? "کرنسی کی علامت (کسٹم)" : lang === "ar" ? "رمز العملة (مخصص)" : "Currency Symbol (Display Preview: " + formatCurrency(50, settingsForm.currency_symbol || "$") + ")"}
                  </label>
                  <input
                    className="input-field"
                    value={settingsForm.currency_symbol || "$"}
                    onChange={(e) => setSettingsForm({ ...settingsForm, currency_symbol: e.target.value })}
                    placeholder="e.g. $, Rs, £, €"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Timezone</label>
                  <input className="input-field" value={settingsForm.timezone || ""} onChange={(e) => setSettingsForm({ ...settingsForm, timezone: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="btn-primary">{t("save")}</button>
            </form>
          )}

          {isSuperAdmin && tab === "backup" && (
            <div className="space-y-6">
              {databaseStatus && (
                <div
                  className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    databaseStatus.isPersistentRemote
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : databaseStatus.mode === "vercel_tmp_ephemeral"
                        ? "border-amber-300 bg-amber-50 text-amber-950"
                        : "border-[#dde5e1] bg-[#f4f7f5] text-[#0b3d2e]"
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold">
                      {databaseStatus.isPersistentRemote
                        ? "Persistent Cloud Database Connected (Turso / libSQL)"
                        : databaseStatus.mode === "vercel_tmp_ephemeral"
                          ? "Warning: Ephemeral Vercel /tmp SQLite Mode"
                          : "Local SQLite File Mode (Development)"}
                    </p>
                    <p className="text-xs opacity-90">
                      {databaseStatus.isPersistentRemote
                        ? "All accounts, admissions, courses, attendance, and payments persist across serverless deployments and instances."
                        : databaseStatus.mode === "vercel_tmp_ephemeral"
                          ? "Set TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, and AUTH_SECRET in Vercel Environment Variables and redeploy for full cross-instance persistence."
                          : "Data is stored locally in data/iqra-lms.db."}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-semibold shrink-0 ${
                      databaseStatus.isPersistentRemote
                        ? "bg-emerald-200/70 text-emerald-900"
                        : databaseStatus.mode === "vercel_tmp_ephemeral"
                          ? "bg-amber-200/80 text-amber-900"
                          : "bg-white border border-[#dde5e1] text-[#0b3d2e]"
                    }`}
                  >
                    {databaseStatus.mode}
                  </span>
                </div>
              )}
              <div className="card-elevated p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#0b3d2e]">Centralized Database Health & Backup</h2>
                  <p className="text-xs text-[#53665e] mt-1">Export a complete JSON snapshot of all institutional tables (passwords excluded).</p>
                </div>
                <a href="/api/super-admin/backup" className="btn-primary shrink-0">
                  <Download className="h-4 w-4" />
                  <span>Download Backup JSON</span>
                </a>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {tableCounts.map((tc) => (
                  <div key={tc.table} className="rounded-xl border border-[#dde5e1] bg-white p-4">
                    <p className="text-xs font-mono text-[#53665e] truncate">{tc.table}</p>
                    <p className="text-2xl font-bold text-[#0b3d2e] mt-1">{tc.count}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create User Modal */}
      <Modal open={userOpen} onClose={() => setUserOpen(false)} title="Create User Account">
        <form onSubmit={createUser} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Full Name *</label>
              <input required className="input-field" value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Role *</label>
              <select className="input-field" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
                <option value="parent">Parent</option>
                <option value="librarian">Librarian</option>
                {isSuperAdmin && <option value="department_head">Department Head</option>}
                {isSuperAdmin && <option value="accountant">Accountant</option>}
                {isSuperAdmin && <option value="admin">Admin</option>}
                {isSuperAdmin && <option value="super_admin">Super Admin</option>}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Email *</label>
              <input type="email" required className="input-field" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Temporary Password *</label>
              <input required minLength={6} className="input-field" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Phone</label>
              <input className="input-field" value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Country</label>
              <input className="input-field" value={userForm.country} onChange={(e) => setUserForm({ ...userForm, country: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUserOpen(false)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">{t("create")}</button>
          </div>
        </form>
      </Modal>

      {/* New Course Modal */}
      <Modal open={courseOpen} onClose={() => setCourseOpen(false)} title="Create New Course">
        <form onSubmit={createCourse} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Code *</label>
              <input required placeholder="IQR-601" className="input-field" value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Category *</label>
              <select className="input-field" value={courseForm.category} onChange={(e) => setCourseForm({ ...courseForm, category: e.target.value })}>
                <option value="qaida">Qaida</option>
                <option value="nazra">Nazra</option>
                <option value="hifz">Hifz</option>
                <option value="tajweed">Tajweed</option>
                <option value="arabic">Arabic</option>
                <option value="tafseer">Tafseer</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Title (English) *</label>
            <input required className="input-field" value={courseForm.titleEn} onChange={(e) => setCourseForm({ ...courseForm, titleEn: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Description *</label>
            <textarea required rows={3} className="input-field" value={courseForm.descriptionEn} onChange={(e) => setCourseForm({ ...courseForm, descriptionEn: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Duration (mo)</label>
              <input type="number" className="input-field" value={courseForm.durationMonths} onChange={(e) => setCourseForm({ ...courseForm, durationMonths: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Sessions/wk</label>
              <input type="number" className="input-field" value={courseForm.sessionsPerWeek} onChange={(e) => setCourseForm({ ...courseForm, sessionsPerWeek: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Fee ({sym}/mo)</label>
              <input type="number" className="input-field" value={courseForm.monthlyFee} onChange={(e) => setCourseForm({ ...courseForm, monthlyFee: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCourseOpen(false)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Create Course</button>
          </div>
        </form>
      </Modal>

      {/* New Class Batch Modal */}
      <Modal open={classOpen} onClose={() => setClassOpen(false)} title="Create Class Batch">
        <form onSubmit={createClass} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Batch Name *</label>
            <input required className="input-field" placeholder="e.g. Evening Nazra Batch C" value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Course *</label>
              <select required className="input-field" value={classForm.courseId} onChange={(e) => setClassForm({ ...classForm, courseId: e.target.value })}>
                <option value="">Select course...</option>
                {data?.courses.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.title_en)}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Teacher</label>
              <select className="input-field" value={classForm.teacherId} onChange={(e) => setClassForm({ ...classForm, teacherId: e.target.value })}>
                <option value="">Unassigned</option>
                {teachersList.map((tch) => <option key={String(tch.id)} value={String(tch.id)}>{String(tch.full_name)}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Days *</label>
              <input required className="input-field" value={classForm.scheduleDays} onChange={(e) => setClassForm({ ...classForm, scheduleDays: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Time *</label>
              <input required className="input-field" value={classForm.scheduleTime} onChange={(e) => setClassForm({ ...classForm, scheduleTime: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setClassOpen(false)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Create Batch</button>
          </div>
        </form>
      </Modal>

      {/* Publish Announcement Modal */}
      <Modal open={annOpen} onClose={() => setAnnOpen(false)} title="Publish Announcement">
        <form onSubmit={publishAnnouncement} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Title *</label>
            <input required className="input-field" value={annForm.titleEn} onChange={(e) => setAnnForm({ ...annForm, titleEn: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Audience</label>
            <select className="input-field" value={annForm.audience} onChange={(e) => setAnnForm({ ...annForm, audience: e.target.value })}>
              <option value="all">All (Public + Portals)</option>
              <option value="public">Public Website Only</option>
              <option value="students">Students</option>
              <option value="teachers">Teachers</option>
              <option value="parents">Parents</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Message *</label>
            <textarea required rows={4} className="input-field" value={annForm.bodyEn} onChange={(e) => setAnnForm({ ...annForm, bodyEn: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#42554d]">
            <input type="checkbox" checked={annForm.isPinned} onChange={(e) => setAnnForm({ ...annForm, isPinned: e.target.checked })} />
            Pin announcement to top
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAnnOpen(false)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Publish</button>
          </div>
        </form>
      </Modal>
    </PortalShell>
  );
}
