"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  BookMarked,
  CalendarCheck,
  Wallet,
  MessageSquare,
  FileText,
  Printer,
  Send,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ActivityFeed } from "@/components/ui/ActivityFeed";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface ParentData {
  settings: { currency_symbol: string; academic_term: string };
  children: Array<{ id: number; full_name: string; email: string; relationship: string }>;
  selectedChildId?: number;
  kpis?: {
    attendanceRate: number;
    progressCount: number;
    coursesCount: number;
    feeBalance: number;
  };
  enrollments?: Array<Record<string, unknown>>;
  attendance?: Array<Record<string, unknown>>;
  progress?: Array<Record<string, unknown>>;
  assignments?: Array<Record<string, unknown>>;
  invoices?: Array<Record<string, unknown>>;
  payments?: Array<Record<string, unknown>>;
  notifications?: Array<Record<string, unknown>>;
  recentActivities?: Array<Record<string, unknown>>;
}

export function ParentPortal({ user }: { user: SessionUser }) {
  const { lang, t } = useLanguage();
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [childId, setChildId] = useState<number | null>(null);
  const [data, setData] = useState<ParentData | null>(null);
  const [messages, setMessages] = useState<Array<Record<string, unknown>>>([]);
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (cid?: number | null) => {
    setLoading(true);
    setError(null);
    try {
      const qs = cid ? `?childId=${cid}` : "";
      const [res, mRes] = await Promise.all([
        fetch(`/api/parent/overview${qs}`),
        fetch("/api/messages"),
      ]);
      if (res.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Unable to load Parent Portal data.");
        return;
      }
      const json = (await res.json()) as ParentData;
      setData(json);
      if (!cid && json.selectedChildId) {
        setChildId((prev) => prev ?? json.selectedChildId ?? null);
      }
      if (mRes.ok) {
        const mJson = await mRes.json();
        setMessages(mJson.messages || []);
      }
    } catch {
      setError("Network error while loading your Parent Dashboard. Please retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(childId);
  }, [childId, load]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipientRole: "teacher",
        studentId: childId,
        subject: msgSubject,
        body: msgBody,
      }),
    });
    if (!res.ok) {
      toast("Could not send message.", "error");
      return;
    }
    toast("Message sent to teacher!", "success");
    setMsgSubject("");
    setMsgBody("");
    load(childId);
  };

  const sym = data?.settings.currency_symbol || "$";

  const navItems: PortalNavItem[] = [
    { id: "overview", label: t("overview"), icon: LayoutDashboard },
    { id: "progress", label: t("navQuranProgress"), icon: BookMarked },
    { id: "attendance", label: t("navAttendance"), icon: CalendarCheck },
    { id: "assignments", label: t("navAssignments"), icon: FileText },
    { id: "fees", label: t("navFees"), icon: Wallet },
    { id: "messages", label: t("navMessages"), icon: MessageSquare },
  ];

  const activeChild = data?.children.find((c) => c.id === data.selectedChildId);

  return (
    <PortalShell
      user={user}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      title={t("brandShort") + " — " + (lang === "ur" ? "والدین پورٹل" : lang === "ar" ? "بوابة ولي الأمر" : "Parent Portal")}
      subtitle={activeChild ? `Viewing progress for ${activeChild.full_name}` : "Family Overview"}
      headerActions={
        data && data.children.length > 0 ? (
          <select
            value={childId || data.selectedChildId || ""}
            onChange={(e) => setChildId(Number(e.target.value))}
            className="rounded-lg border border-[#cbd7d1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0b3d2e] outline-none"
          >
            {data.children.map((c) => (
              <option key={c.id} value={c.id}>{c.full_name}</option>
            ))}
          </select>
        ) : undefined
      }
    >
      {error ? (
        <div className="card-elevated p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={() => load(childId)} className="btn-primary !py-2 !text-xs">Retry</button>
            <a href="/login?expired=1" className="btn-outline !py-2 !text-xs">Sign In Again</a>
          </div>
        </div>
      ) : loading || !data ? (
        <div className="py-16 text-center text-sm text-[#53665e]">{t("loading")}</div>
      ) : data.children.length === 0 ? (
        <div className="card-elevated p-10 text-center text-sm text-[#53665e]">
          No children are currently linked to this parent account. Contact administration to link student profiles.
        </div>
      ) : (
        <div className="space-y-6">
          {tab === "overview" && data.kpis && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard label="Attendance Rate" value={`${data.kpis.attendanceRate}%`} icon={CalendarCheck} accent="emerald" />
                <StatCard label="Quran Progress Logs" value={data.kpis.progressCount} icon={BookMarked} accent="gold" />
                <StatCard label="Enrolled Programs" value={data.kpis.coursesCount} icon={FileText} accent="sky" />
                <StatCard label="Pending Fee Balance" value={formatCurrency(data.kpis.feeBalance, sym)} icon={Wallet} accent={data.kpis.feeBalance > 0 ? "rose" : "emerald"} />
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="card-elevated p-6 space-y-3">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Latest Sabaq & Teacher Notes</h2>
                  {(data.progress || []).slice(0, 4).map((p) => (
                    <div key={String(p.id)} className="rounded-xl border border-[#e6eeea] bg-[#fafaf7] p-4 flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={String(p.lesson_type)} />
                          <span className="font-bold text-sm text-[#0b3d2e]">{String(p.surah_name)}</span>
                        </div>
                        <p className="text-xs text-[#53665e] mt-1">{formatDate(String(p.record_date), lang)} • {String(p.teacher_name)}</p>
                        {Boolean(p.remarks) && <p className="text-xs italic text-[#42554d] mt-1">“{String(p.remarks)}”</p>}
                      </div>
                      <StatusBadge status={String(p.quality)} />
                    </div>
                  ))}
                </div>

                <div className="card-elevated p-6 space-y-3">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Enrolled Classes & Teachers</h2>
                  {(data.enrollments || []).map((en) => (
                    <div key={String(en.id)} className="rounded-xl border border-[#e6eeea] bg-[#fafaf7] p-4">
                      <p className="font-bold text-sm text-[#0b3d2e]">{String(en.title_en)}</p>
                      <p className="text-xs text-[#53665e] mt-0.5">{String(en.class_name)} • {String(en.schedule_days)} {String(en.schedule_time)}</p>
                      <p className="text-xs text-[#0f513c] font-semibold mt-1">Teacher: {String(en.teacher_name || "TBA")}</p>
                    </div>
                  ))}
                </div>
              </div>

              <ActivityFeed
                activities={data.recentActivities as never}
                notifications={data.notifications as never}
                title={activeChild ? `Recent Activity — ${activeChild.full_name}` : undefined}
              />
            </>
          )}

          {tab === "progress" && (
            <div className="card-elevated overflow-hidden">
              <div className="p-5 border-b border-[#dde5e1]">
                <h2 className="text-base font-bold text-[#0b3d2e]">Quran Progress Timeline — {activeChild?.full_name}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                    <tr>
                      <th className="px-5 py-3 text-start">{t("date")}</th>
                      <th className="px-5 py-3 text-start">Type</th>
                      <th className="px-5 py-3 text-start">Surah / Lesson</th>
                      <th className="px-5 py-3 text-start">Quality</th>
                      <th className="px-5 py-3 text-start">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0]">
                    {(data.progress || []).map((p) => (
                      <tr key={String(p.id)}>
                        <td className="px-5 py-3 whitespace-nowrap">{formatDate(String(p.record_date), lang)}</td>
                        <td className="px-5 py-3"><StatusBadge status={String(p.lesson_type)} /></td>
                        <td className="px-5 py-3 font-semibold text-[#0b3d2e]">{String(p.surah_name)} {p.ayah_from ? `(${p.ayah_from}–${p.ayah_to})` : ""}</td>
                        <td className="px-5 py-3"><StatusBadge status={String(p.quality)} /></td>
                        <td className="px-5 py-3 text-xs text-[#53665e]">{String(p.remarks || "—")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "attendance" && (
            <div className="card-elevated overflow-hidden">
              <div className="p-5 border-b border-[#dde5e1]">
                <h2 className="text-base font-bold text-[#0b3d2e]">Attendance Log — {activeChild?.full_name}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                    <tr>
                      <th className="px-5 py-3 text-start">{t("date")}</th>
                      <th className="px-5 py-3 text-start">Class</th>
                      <th className="px-5 py-3 text-start">{t("status")}</th>
                      <th className="px-5 py-3 text-start">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0]">
                    {(data.attendance || []).map((a) => (
                      <tr key={String(a.id)}>
                        <td className="px-5 py-3">{formatDate(String(a.date), lang)}</td>
                        <td className="px-5 py-3">{String(a.class_name)}</td>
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
            <div className="space-y-3">
              {(data.assignments || []).map((a) => (
                <div key={String(a.id)} className="card-elevated p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-[#0b3d2e]">{String(a.title)}</p>
                    <p className="text-xs text-[#53665e]">{String(a.class_name)} • Due {formatDate(String(a.due_date), lang)}</p>
                    {Boolean(a.feedback) && <p className="text-xs italic text-[#0f513c] mt-1">Teacher: {String(a.feedback)}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    {a.marks !== null && a.marks !== undefined && (
                      <span className="text-sm font-bold text-[#0b3d2e]">{String(a.marks)} / {String(a.max_marks)}</span>
                    )}
                    <StatusBadge status={String(a.submission_status || "pending")} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "fees" && (
            <div className="space-y-5">
              <div className="card-elevated overflow-hidden">
                <div className="p-5 border-b border-[#dde5e1] flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#0b3d2e]">Invoices & Payment Status</h2>
                  <button type="button" onClick={() => window.print()} className="btn-outline !py-1.5 !text-xs no-print">
                    <Printer className="h-3.5 w-3.5" />
                    <span>{t("print")}</span>
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                      <tr>
                        <th className="px-5 py-3 text-start">Invoice</th>
                        <th className="px-5 py-3 text-start">Month</th>
                        <th className="px-5 py-3 text-start">Total</th>
                        <th className="px-5 py-3 text-start">Paid</th>
                        <th className="px-5 py-3 text-start">{t("status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0]">
                      {(data.invoices || []).map((i) => (
                        <tr key={String(i.id)}>
                          <td className="px-5 py-3 font-mono font-semibold">{String(i.invoice_number)}</td>
                          <td className="px-5 py-3">{String(i.billing_month)}</td>
                          <td className="px-5 py-3 font-semibold">{formatCurrency(Number(i.total_amount), sym)}</td>
                          <td className="px-5 py-3 text-emerald-700 font-semibold">{formatCurrency(Number(i.paid_amount), sym)}</td>
                          <td className="px-5 py-3"><StatusBadge status={String(i.status)} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "messages" && (
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 card-elevated p-6">
                <h2 className="text-base font-bold text-[#0b3d2e] mb-4">Message Teacher / Admin</h2>
                <form onSubmit={sendMessage} className="space-y-3">
                  <input required placeholder="Subject" className="input-field" value={msgSubject} onChange={(e) => setMsgSubject(e.target.value)} />
                  <textarea required rows={4} placeholder="Write your message regarding your child..." className="input-field" value={msgBody} onChange={(e) => setMsgBody(e.target.value)} />
                  <button type="submit" className="btn-primary w-full">
                    <Send className="h-4 w-4" />
                    <span>Send Message</span>
                  </button>
                </form>
              </div>
              <div className="lg:col-span-7 card-elevated p-6 space-y-3">
                <h2 className="text-base font-bold text-[#0b3d2e]">Message History</h2>
                {messages.map((m) => (
                  <div key={String(m.id)} className="rounded-xl border border-[#e6eeea] bg-[#fafaf7] p-4">
                    <div className="flex items-center justify-between text-xs text-[#53665e]">
                      <span className="font-bold text-[#0f513c]">{String(m.sender_name)}</span>
                      <span>{formatDate(String(m.created_at), lang)}</span>
                    </div>
                    <p className="font-bold text-sm text-[#0b3d2e] mt-1">{String(m.subject)}</p>
                    <p className="text-xs text-[#42554d] mt-1">{String(m.body)}</p>
                  </div>
                ))}
                {messages.length === 0 && <p className="text-sm text-[#53665e]">No messages yet.</p>}
              </div>
            </div>
          )}
        </div>
      )}
    </PortalShell>
  );
}
