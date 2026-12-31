"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  ClipboardCheck,
  BookOpen,
  Megaphone,
  Mail,
  Settings,
  ShieldAlert,
  Database,
  Plus,
  Download,
  Trash2,
  MessageCircle,
  KeyRound,
  Eye,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";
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
    totalAdmissions: number;
    pendingAdmissions: number;
    approvedAdmissions: number;
    rejectedAdmissions: number;
    totalCourses: number;
    publishedCourses: number;
    openInquiries: number;
  };
  courses: Array<Record<string, unknown>>;
  admissions: Array<Record<string, unknown>>;
  announcements: Array<Record<string, unknown>>;
  inquiries: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
}

export function AdminPortal({
  user,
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
  const [tableCounts, setTableCounts] = useState<Array<{ table: string; count: number }>>([]);
  const [databaseStatus, setDatabaseStatus] = useState<{ mode: string; isPersistentRemote: boolean } | null>(null);
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});

  // Admissions filtering & details modal
  const [admissionFilter, setAdmissionFilter] = useState<
    "ALL" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "INFO_REQUESTED"
  >("ALL");
  const [admissionSearch, setAdmissionSearch] = useState("");
  const [selectedAdmission, setSelectedAdmission] = useState<Record<string, unknown> | null>(null);

  // Announcement modal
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
        fetch("/api/admin/overview", { cache: "no-store" }),
        fetch("/api/super-admin/settings", { cache: "no-store" }),
      ]);
      if (res.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Unable to load Super Admin Dashboard data.");
        return;
      }
      const json = (await res.json()) as AdminData;
      setData(json);
      setSettingsForm(json.settings as unknown as Record<string, string>);
      if (sRes.ok) {
        const sJson = await sRes.json();
        setTableCounts(sJson.tableCounts || []);
        setDatabaseStatus(sJson.databaseStatus || null);
      }
    } catch {
      setError("Network error while loading dashboard data. Please retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decideAdmission = async (
    id: number,
    status: "APPROVED" | "REJECTED" | "INFO_REQUESTED"
  ) => {
    const res = await fetch("/api/admin/admissions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(out.error || "Failed to update application.", "error");
      return;
    }
    toast(`Admission status updated to ${status.replace("_", " ")}.`, "success");
    if (selectedAdmission && Number(selectedAdmission.id) === id) {
      setSelectedAdmission({ ...selectedAdmission, status });
    }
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

  const deleteAdmission = async (id: number, appNo: string) => {
    const confirmed = window.confirm(`Are you sure you want to permanently delete admission ${appNo}?`);
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/admin/admissions?id=${id}`, { method: "DELETE" });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(out.error || "Failed to delete admission application.", "error");
        return;
      }
      toast(`Admission ${appNo} deleted.`, "success");
      if (selectedAdmission && Number(selectedAdmission.id) === id) {
        setSelectedAdmission(null);
      }
      load();
    } catch {
      toast("Network error while deleting admission.", "error");
    }
  };

  const deleteAnnouncement = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/announcements?id=${id}`, { method: "DELETE" });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(out.error || "Failed to delete announcement.", "error");
        return;
      }
      toast("Announcement deleted.", "success");
      load();
    } catch {
      toast("Network error while deleting announcement.", "error");
    }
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

  const sym = data?.settings.currency_symbol || "Rs";

  const filteredAdmissions = (data?.admissions || []).filter((a) => {
    const st = String(a.status || "").toUpperCase();
    const matchesStatus =
      admissionFilter === "ALL" ||
      st === admissionFilter ||
      (admissionFilter === "PENDING_REVIEW" && st === "PENDING");
    const q = admissionSearch.trim().toLowerCase();
    if (!q) return matchesStatus;
    const hay = [
      a.application_no,
      a.student_name,
      a.father_name,
      a.parent_name,
      a.phone,
      a.whatsapp_number,
      a.email,
      a.course_title,
      a.department,
      a.country,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return matchesStatus && hay.includes(q);
  });

  const navItems: PortalNavItem[] = [
    { id: "overview", label: t("overview"), icon: LayoutDashboard },
    {
      id: "admissions",
      label: lang === "ur" ? "داخلہ درخواستیں" : lang === "ar" ? "طلبات القبول" : "Admissions",
      icon: ClipboardCheck,
      badge: data?.kpis.pendingAdmissions,
    },
    { id: "courses", label: t("navCoursesMgr"), icon: BookOpen },
    { id: "announcements", label: t("navAnnouncements"), icon: Megaphone },
    { id: "inquiries", label: t("navInquiries"), icon: Mail, badge: data?.kpis.openInquiries },
    { id: "wa_logs", label: "WhatsApp Logs", icon: MessageCircle },
    { id: "wa_settings", label: "WhatsApp Settings", icon: Settings },
    { id: "security_2fa", label: "Security & 2FA", icon: KeyRound },
    { id: "audit", label: t("navAuditLogs"), icon: ShieldAlert },
    { id: "settings", label: t("navSettings"), icon: Settings },
    { id: "backup", label: t("navBackup"), icon: Database },
  ];

  const renderAdmissionTable = (rows: Array<Record<string, unknown>>, compact = false) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
          <tr>
            <th className="px-4 py-3 text-start">App #</th>
            <th className="px-4 py-3 text-start">Student & Father</th>
            <th className="px-4 py-3 text-start">Contact / WhatsApp</th>
            <th className="px-4 py-3 text-start">Course / Dept</th>
            {!compact && <th className="px-4 py-3 text-start">Docs</th>}
            <th className="px-4 py-3 text-start">Submitted</th>
            <th className="px-4 py-3 text-start">{t("status")}</th>
            <th className="px-4 py-3 text-end">{t("actions")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef3f0]">
          {rows.map((a) => {
            const st = String(a.status || "").toUpperCase();
            const isPending = st === "PENDING_REVIEW" || st === "PENDING";
            return (
              <tr key={String(a.id)} className="hover:bg-[#fafaf7]">
                <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                  {String(a.application_no)}
                </td>
                <td className="px-4 py-3">
                  <p className="font-bold text-[#0b3d2e]">{String(a.student_name)}</p>
                  <p className="text-xs text-[#53665e]">
                    Father: {String(a.father_name || a.parent_name || "—")}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap">
                  <div>{String(a.phone || "—")}</div>
                  {Boolean(a.whatsapp_number) && (
                    <div className="text-emerald-700 font-mono">WA: {String(a.whatsapp_number)}</div>
                  )}
                  {Boolean(a.email) && <div className="text-[#53665e]">{String(a.email)}</div>}
                </td>
                <td className="px-4 py-3 text-xs font-medium">
                  <div>{String(a.course_title || "—")}</div>
                  <div className="text-[#53665e]">{String(a.department || "")}</div>
                </td>
                {!compact && (
                  <td className="px-4 py-3 text-xs whitespace-nowrap space-x-2">
                    {Boolean(a.photo_url) && (
                      <a href={String(a.photo_url)} target="_blank" rel="noreferrer" className="text-[#0f513c] underline">
                        Photo
                      </a>
                    )}
                    {Boolean(a.documents_url) && (
                      <a href={String(a.documents_url)} target="_blank" rel="noreferrer" className="text-[#c9972c] underline">
                        Doc
                      </a>
                    )}
                    {!a.photo_url && !a.documents_url && <span className="text-[#53665e]">—</span>}
                  </td>
                )}
                <td className="px-4 py-3 text-xs text-[#53665e] whitespace-nowrap">
                  {a.created_at ? formatDate(String(a.created_at), lang) : "—"}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <StatusBadge
                    status={st === "APPROVED" ? "approved" : st === "REJECTED" ? "rejected" : "pending"}
                    label={st.replace("_", " ")}
                  />
                </td>
                <td className="px-4 py-3 text-end whitespace-nowrap">
                  <div className="inline-flex gap-1.5 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectedAdmission(a)}
                      className="btn-outline !py-1 !px-2 !text-xs"
                      title="View full application"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View</span>
                    </button>
                    {(isPending || st === "INFO_REQUESTED") && (
                      <>
                        <button
                          type="button"
                          onClick={() => decideAdmission(Number(a.id), "APPROVED")}
                          className="btn-primary !py-1 !px-2.5 !text-xs"
                        >
                          {t("approve")}
                        </button>
                        {!compact && (
                          <button
                            type="button"
                            onClick={() => decideAdmission(Number(a.id), "INFO_REQUESTED")}
                            className="btn-outline !py-1 !px-2 !text-xs"
                          >
                            Need Info
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => decideAdmission(Number(a.id), "REJECTED")}
                          className="btn-outline !py-1 !px-2.5 !text-xs !text-rose-700"
                        >
                          {t("reject")}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteAdmission(Number(a.id), String(a.application_no))}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Delete application"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={compact ? 7 : 8} className="px-4 py-10 text-center text-sm text-[#53665e]">
                No admission applications found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <PortalShell
      user={user}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      title={
        t("brandShort") +
        " — " +
        (lang === "ur"
          ? "سپر ایڈمن پینل"
          : lang === "ar"
            ? "لوحة المدير العام"
            : "Super Admin Panel")
      }
      subtitle="Online Admissions Management, Courses, WhatsApp Alerts & Institution Settings"
    >
      {error ? (
        <div className="card-elevated p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={load} className="btn-primary !py-2 !text-xs">
              Retry
            </button>
            <a href="/login?expired=1" className="btn-outline !py-2 !text-xs">
              Sign In Again
            </a>
          </div>
        </div>
      ) : loading || !data ? (
        <div className="py-16 text-center text-sm text-[#53665e]">{t("loading")}</div>
      ) : (
        <div className="space-y-6">
          {tab !== "backup" &&
            databaseStatus &&
            !databaseStatus.isPersistentRemote &&
            databaseStatus.mode === "vercel_tmp_ephemeral" && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 text-amber-950 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-sm font-bold flex items-center gap-2">
                      <Database className="h-4 w-4 text-amber-700 shrink-0" />
                      Database Persistence Warning — Ephemeral Vercel /tmp Mode Active
                    </p>
                    <p className="text-xs leading-relaxed text-amber-900">
                      Submitted admission applications will NOT persist across Vercel serverless instances until a remote database is connected.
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
                <StatCard
                  label="Total Admissions"
                  value={data.kpis.totalAdmissions}
                  sublabel={`${data.kpis.rejectedAdmissions} rejected`}
                  icon={ClipboardCheck}
                  accent="emerald"
                />
                <StatCard
                  label="Pending Review"
                  value={data.kpis.pendingAdmissions}
                  sublabel="Needs Super Admin action"
                  icon={Clock}
                  accent={data.kpis.pendingAdmissions > 0 ? "rose" : "sky"}
                />
                <StatCard
                  label="Approved Admissions"
                  value={data.kpis.approvedAdmissions}
                  sublabel="Confirmed students"
                  icon={CheckCircle2}
                  accent="gold"
                />
                <StatCard
                  label="Published Courses"
                  value={data.kpis.publishedCourses}
                  sublabel={`${data.kpis.totalCourses} total • ${data.kpis.openInquiries} open inquiries`}
                  icon={BookOpen}
                  accent="indigo"
                />
              </div>

              <div className="card-elevated overflow-hidden">
                <div className="p-5 border-b border-[#dde5e1] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#0b3d2e]">
                      {lang === "ur"
                        ? "حالیہ داخلہ درخواستیں"
                        : lang === "ar"
                          ? "أحدث طلبات القبول"
                          : "Recent Admission Applications"}
                    </h2>
                    <p className="text-xs text-[#53665e] mt-0.5">
                      See who submitted an admission application and review full details.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("admissions")}
                    className="btn-primary !py-1.5 !px-3.5 !text-xs"
                  >
                    View All Admissions ({data.kpis.totalAdmissions})
                  </button>
                </div>
                {renderAdmissionTable(data.admissions.slice(0, 10), true)}
              </div>
            </>
          )}

          {tab === "admissions" && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {([
                    ["ALL", "All Applications"],
                    ["PENDING_REVIEW", "Pending Review"],
                    ["APPROVED", "Approved"],
                    ["INFO_REQUESTED", "Info Requested"],
                    ["REJECTED", "Rejected"],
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
                <div className="relative w-full md:w-72">
                  <Search className="h-4 w-4 text-[#53665e] absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={admissionSearch}
                    onChange={(e) => setAdmissionSearch(e.target.value)}
                    placeholder="Search name, ID, phone, course..."
                    className="input-field !ps-9 !py-2 !text-xs"
                  />
                </div>
              </div>

              <div className="card-elevated overflow-hidden">
                <div className="p-5 border-b border-[#dde5e1]">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Admission Applications</h2>
                  <p className="text-xs text-[#53665e] mt-0.5">
                    Showing {filteredAdmissions.length} of {data.admissions.length} applications. Click View to see complete applicant details.
                  </p>
                </div>
                {renderAdmissionTable(filteredAdmissions, false)}
              </div>
            </div>
          )}

          {tab === "courses" && (
            <CourseManager currencySymbol={sym} canManageMeta={true} onChanged={load} />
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
                        <span className="px-2 py-0.5 rounded-full bg-[#e7f3ee] text-[#0b3d2e] font-bold uppercase">
                          {String(a.audience)}
                        </span>
                        <span className="text-[#53665e]">{formatDate(String(a.created_at), lang)}</span>
                      </div>
                      <h3 className="font-bold text-[#0b3d2e] mt-1">{String(a.title_en)}</h3>
                      <p className="text-xs text-[#53665e] mt-1">{String(a.body_en)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAnnouncement(Number(a.id))}
                      className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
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
                <div
                  key={String(inq.id)}
                  className="card-elevated p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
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
              {data.inquiries.length === 0 && (
                <div className="card-elevated p-8 text-center text-sm text-[#53665e]">
                  No contact inquiries yet.
                </div>
              )}
            </div>
          )}

          {tab === "wa_logs" && <WhatsAppPanel view="logs" />}
          {tab === "wa_settings" && <WhatsAppPanel view="settings" />}
          {tab === "security_2fa" && (
            <SecurityGovernancePanel mode="2fa" currentUserId={user.id} onChanged={load} />
          )}

          {tab === "audit" && (
            <div className="card-elevated overflow-hidden">
              <div className="p-5 border-b border-[#dde5e1]">
                <h2 className="text-base font-bold text-[#0b3d2e]">Security & Activity Audit Log</h2>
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
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-[#53665e]">
                          {String(l.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-[#0b3d2e]">
                            {String(l.user_email || "public")}
                          </span>
                          <span className="block text-[10px] text-[#53665e] uppercase">
                            {String(l.user_role)}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-[#0f513c]">
                          {String(l.action)}
                        </td>
                        <td className="px-4 py-3 text-[#42554d]">{String(l.details)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "settings" && (
            <form onSubmit={saveSettings} className="card-elevated p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#0b3d2e]">Global Institution Settings</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">
                    Institute Name (English)
                  </label>
                  <input
                    className="input-field"
                    value={settingsForm.institute_name_en || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, institute_name_en: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">
                    Institute Name (Urdu)
                  </label>
                  <input
                    dir="rtl"
                    className="input-field"
                    value={settingsForm.institute_name_ur || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, institute_name_ur: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">
                    Institute Name (Arabic)
                  </label>
                  <input
                    dir="rtl"
                    className="input-field"
                    value={settingsForm.institute_name_ar || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, institute_name_ar: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Academic Term</label>
                  <input
                    className="input-field"
                    value={settingsForm.academic_term || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, academic_term: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Contact Email</label>
                  <input
                    className="input-field"
                    value={settingsForm.contact_email || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, contact_email: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">
                    Contact Phone / WhatsApp
                  </label>
                  <input
                    className="input-field"
                    value={settingsForm.contact_phone || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, contact_phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">
                    {lang === "ur"
                      ? "کورس فیس کرنسی"
                      : lang === "ar"
                        ? "عملة رسوم الدورات"
                        : "Course Fee Currency"}
                  </label>
                  <select
                    className="input-field"
                    value={settingsForm.currency || "PKR"}
                    onChange={(e) => {
                      const code = e.target.value;
                      const symbolMap: Record<string, string> = {
                        PKR: "Rs",
                        USD: "$",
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
                    <option value="PKR">PKR — Pakistani Rupee (Rs)</option>
                    <option value="USD">USD — US Dollar ($)</option>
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
                    {lang === "ur"
                      ? "کرنسی کی علامت (کسٹم)"
                      : lang === "ar"
                        ? "رمز العملة (مخصص)"
                        : "Currency Symbol (Preview: " + formatCurrency(5000, settingsForm.currency_symbol || "Rs") + ")"}
                  </label>
                  <input
                    className="input-field"
                    value={settingsForm.currency_symbol || "Rs"}
                    onChange={(e) => setSettingsForm({ ...settingsForm, currency_symbol: e.target.value })}
                    placeholder="e.g. Rs, $, £, €"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Timezone</label>
                  <input
                    className="input-field"
                    value={settingsForm.timezone || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, timezone: e.target.value })}
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary">
                {t("save")}
              </button>
            </form>
          )}

          {tab === "backup" && (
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
                        ? "All admission applications, courses, settings, and WhatsApp logs persist across serverless deployments and instances."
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
                  <h2 className="text-lg font-bold text-[#0b3d2e]">Database Health & Backup</h2>
                  <p className="text-xs text-[#53665e] mt-1">
                    Export a complete JSON snapshot of admissions, courses, settings, and logs (passwords excluded).
                  </p>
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

      {/* Full Admission Details Modal */}
      <Modal
        open={Boolean(selectedAdmission)}
        onClose={() => setSelectedAdmission(null)}
        title={`Admission Application — ${String(selectedAdmission?.application_no || "")}`}
      >
        {selectedAdmission && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#eef3f0]">
              <div>
                <p className="text-lg font-bold text-[#0b3d2e]">
                  {String(selectedAdmission.student_name)}
                </p>
                <p className="text-xs text-[#53665e]">
                  Father: {String(selectedAdmission.father_name || selectedAdmission.parent_name || "—")}
                </p>
              </div>
              <StatusBadge
                status={
                  String(selectedAdmission.status).toUpperCase() === "APPROVED"
                    ? "approved"
                    : String(selectedAdmission.status).toUpperCase() === "REJECTED"
                      ? "rejected"
                      : "pending"
                }
                label={String(selectedAdmission.status).replace("_", " ")}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-[#f4f7f5] p-3">
                <p className="text-[#53665e]">Course Applied For</p>
                <p className="font-bold text-[#0b3d2e] mt-0.5">
                  {String(selectedAdmission.course_title || "—")}
                </p>
              </div>
              <div className="rounded-lg bg-[#f4f7f5] p-3">
                <p className="text-[#53665e]">Department</p>
                <p className="font-bold text-[#0b3d2e] mt-0.5">
                  {String(selectedAdmission.department || "—")}
                </p>
              </div>
              <div className="rounded-lg bg-[#f4f7f5] p-3">
                <p className="text-[#53665e]">Phone Number</p>
                <p className="font-bold text-[#0b3d2e] mt-0.5" dir="ltr">
                  {String(selectedAdmission.phone || "—")}
                </p>
              </div>
              <div className="rounded-lg bg-[#f4f7f5] p-3">
                <p className="text-[#53665e]">WhatsApp Number</p>
                <p className="font-bold text-emerald-700 mt-0.5" dir="ltr">
                  {String(selectedAdmission.whatsapp_number || "—")}
                </p>
              </div>
              <div className="rounded-lg bg-[#f4f7f5] p-3">
                <p className="text-[#53665e]">Email</p>
                <p className="font-semibold text-[#0b3d2e] mt-0.5">
                  {String(selectedAdmission.email || "—")}
                </p>
              </div>
              <div className="rounded-lg bg-[#f4f7f5] p-3">
                <p className="text-[#53665e]">Gender / DOB / Age</p>
                <p className="font-semibold text-[#0b3d2e] mt-0.5">
                  {String(selectedAdmission.gender || "—")} • {String(selectedAdmission.date_of_birth || "—")}
                  {selectedAdmission.age ? ` (${String(selectedAdmission.age)} yrs)` : ""}
                </p>
              </div>
              <div className="rounded-lg bg-[#f4f7f5] p-3">
                <p className="text-[#53665e]">Country / Preferred Time</p>
                <p className="font-semibold text-[#0b3d2e] mt-0.5">
                  {String(selectedAdmission.country || "—")} • {String(selectedAdmission.preferred_time || "—")}
                </p>
              </div>
              <div className="rounded-lg bg-[#f4f7f5] p-3">
                <p className="text-[#53665e]">Previous Education</p>
                <p className="font-semibold text-[#0b3d2e] mt-0.5">
                  {String(selectedAdmission.previous_education || "—")}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="rounded-lg border border-[#eef3f0] p-3">
                <p className="text-[#53665e] font-semibold">Residential Address</p>
                <p className="text-[#0b3d2e] mt-0.5">{String(selectedAdmission.address || "—")}</p>
              </div>
              {Boolean(selectedAdmission.guardian_info) && (
                <div className="rounded-lg border border-[#eef3f0] p-3">
                  <p className="text-[#53665e] font-semibold">Guardian Information</p>
                  <p className="text-[#0b3d2e] mt-0.5">{String(selectedAdmission.guardian_info)}</p>
                </div>
              )}
              {Boolean(selectedAdmission.notes) && (
                <div className="rounded-lg border border-[#eef3f0] p-3">
                  <p className="text-[#53665e] font-semibold">Additional Information / Notes</p>
                  <p className="text-[#0b3d2e] mt-0.5">{String(selectedAdmission.notes)}</p>
                </div>
              )}
              {(Boolean(selectedAdmission.photo_url) || Boolean(selectedAdmission.documents_url)) && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {Boolean(selectedAdmission.photo_url) && (
                    <a
                      href={String(selectedAdmission.photo_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-outline !py-1.5 !px-3 !text-xs"
                    >
                      Open Student Photo
                    </a>
                  )}
                  {Boolean(selectedAdmission.documents_url) && (
                    <a
                      href={String(selectedAdmission.documents_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-outline !py-1.5 !px-3 !text-xs"
                    >
                      Open Supporting Document
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#eef3f0]">
              <button
                type="button"
                onClick={() => decideAdmission(Number(selectedAdmission.id), "APPROVED")}
                className="btn-primary !py-2 !px-3.5 !text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                onClick={() => decideAdmission(Number(selectedAdmission.id), "INFO_REQUESTED")}
                className="btn-outline !py-2 !px-3.5 !text-xs"
              >
                Need Info
              </button>
              <button
                type="button"
                onClick={() => decideAdmission(Number(selectedAdmission.id), "REJECTED")}
                className="btn-outline !py-2 !px-3.5 !text-xs !text-rose-700"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Reject</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  deleteAdmission(
                    Number(selectedAdmission.id),
                    String(selectedAdmission.application_no)
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Publish Announcement Modal */}
      <Modal open={annOpen} onClose={() => setAnnOpen(false)} title="Publish Announcement">
        <form onSubmit={publishAnnouncement} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Title *</label>
            <input
              required
              className="input-field"
              value={annForm.titleEn}
              onChange={(e) => setAnnForm({ ...annForm, titleEn: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Audience</label>
            <select
              className="input-field"
              value={annForm.audience}
              onChange={(e) => setAnnForm({ ...annForm, audience: e.target.value })}
            >
              <option value="all">All (Public Website)</option>
              <option value="public">Public Website Only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Message *</label>
            <textarea
              required
              rows={4}
              className="input-field"
              value={annForm.bodyEn}
              onChange={(e) => setAnnForm({ ...annForm, bodyEn: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#42554d]">
            <input
              type="checkbox"
              checked={annForm.isPinned}
              onChange={(e) => setAnnForm({ ...annForm, isPinned: e.target.checked })}
            />
            Pin announcement to top
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAnnOpen(false)} className="btn-outline">
              {t("cancel")}
            </button>
            <button type="submit" className="btn-primary">
              Publish
            </button>
          </div>
        </form>
      </Modal>
    </PortalShell>
  );
}
