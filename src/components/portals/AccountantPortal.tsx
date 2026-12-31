"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  CreditCard,
  TrendingDown,
  BarChart3,
  Plus,
  Download,
  Printer,
  Trash2,
  AlertTriangle,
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
import { csvEscape, formatCurrency, formatDate, todayIso } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface AccountantData {
  settings: { currency_symbol: string; institute_name_en: string; contact_email: string };
  kpis: {
    totalBilled: number;
    totalCollected: number;
    totalPending: number;
    totalExpenses: number;
    netBalance: number;
    overdueCount: number;
    collectionRate: number;
  };
  revenueByCourse: Array<{ course: string; billed: number; collected: number }>;
  monthlyTrend: Array<{ month: string; billed: number; collected: number }>;
  invoices: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
  expenses: Array<Record<string, unknown>>;
  students: Array<{ id: number; full_name: string; email: string }>;
  courses: Array<{ id: number; code: string; title_en: string; monthly_fee: number }>;
}

export function AccountantPortal({ user }: { user: SessionUser }) {
  const { lang, t } = useLanguage();
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<AccountantData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState("all");

  // Modals
  const [invOpen, setInvOpen] = useState(false);
  const [invForm, setInvForm] = useState({
    studentId: "",
    courseId: "",
    billingMonth: "",
    amount: "75",
    discount: "0",
    dueDate: "",
    notes: "",
  });

  const [payInvoice, setPayInvoice] = useState<Record<string, unknown> | null>(null);
  const [payForm, setPayForm] = useState({
    amount: "",
    paymentMethod: "bank_transfer",
    referenceNo: "",
    paymentDate: "",
    notes: "",
  });

  const [expOpen, setExpOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    category: "salary",
    title: "",
    amount: "",
    expenseDate: "",
    paidTo: "",
    notes: "",
  });

  useEffect(() => {
    const today = todayIso();
    const month = today.slice(0, 7);
    setInvForm((f) => (f.dueDate ? f : { ...f, billingMonth: month, dueDate: today }));
    setPayForm((f) => (f.paymentDate ? f : { ...f, paymentDate: today }));
    setExpForm((f) => (f.expenseDate ? f : { ...f, expenseDate: today }));
  }, []);

  const [receiptView, setReceiptView] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/accountant/overview");
      if (res.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Unable to load Accountant Portal data.");
        return;
      }
      setData(await res.json());
    } catch {
      setError("Network error while loading your Accountant Dashboard. Please retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sym = data?.settings.currency_symbol || "$";

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/accountant/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(invForm),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Failed to create invoice.", "error");
      return;
    }
    toast(`Issued invoice ${out.invoiceNumber}!`, "success");
    setInvOpen(false);
    load();
  };

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    const res = await fetch("/api/accountant/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: payInvoice.id,
        ...payForm,
      }),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Payment failed.", "error");
      return;
    }
    toast(`Payment recorded — Receipt ${out.receiptNumber}`, "success");
    setPayInvoice(null);
    load();
  };

  const createExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/accountant/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(expForm),
    });
    if (!res.ok) {
      toast("Could not save expense.", "error");
      return;
    }
    toast("Expense recorded!", "success");
    setExpOpen(false);
    setExpForm({ category: "salary", title: "", amount: "", expenseDate: todayIso(), paidTo: "", notes: "" });
    load();
  };

  const deleteExpense = async (id: number) => {
    const res = await fetch(`/api/accountant/expenses?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Expense removed.", "info");
      load();
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const header = ["Invoice#", "Student", "Month", "Course", "Total", "Paid", "DueDate", "Status"];
    const rows = data.invoices.map((i) =>
      [i.invoice_number, i.student_name, i.billing_month, i.course_title, i.total_amount, i.paid_amount, i.due_date, i.status]
        .map(csvEscape)
        .join(",")
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `iqra-invoices-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredInvoices = (data?.invoices || []).filter(
    (i) => filterStatus === "all" || i.status === filterStatus
  );

  const navItems: PortalNavItem[] = [
    { id: "overview", label: t("overview"), icon: LayoutDashboard },
    { id: "invoices", label: t("navFees"), icon: FileText, badge: data?.kpis.overdueCount },
    { id: "payments", label: t("navPayments"), icon: CreditCard },
    { id: "expenses", label: t("navExpenses"), icon: TrendingDown },
    { id: "reports", label: t("navReports"), icon: BarChart3 },
  ];

  return (
    <PortalShell
      user={user}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      title={t("brandShort") + " — " + (lang === "ur" ? "اکاؤنٹنٹ پورٹل" : lang === "ar" ? "بوابة المحاسب" : "Accountant Portal")}
      subtitle="Fee billing, payment receipts, expenses & financial reports"
      headerActions={
        <button type="button" onClick={() => setInvOpen(true)} className="btn-primary !py-1.5 !px-3 !text-xs hidden sm:inline-flex">
          <Plus className="h-3.5 w-3.5" />
          <span>New Invoice</span>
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
                <StatCard label="Total Collected" value={formatCurrency(data.kpis.totalCollected, sym)} sublabel={`${data.kpis.collectionRate}% collection rate`} icon={CreditCard} accent="emerald" />
                <StatCard label="Pending Receivable" value={formatCurrency(data.kpis.totalPending, sym)} sublabel={`${data.kpis.overdueCount} overdue invoices`} icon={AlertTriangle} accent="rose" />
                <StatCard label="Total Expenses" value={formatCurrency(data.kpis.totalExpenses, sym)} icon={TrendingDown} accent="gold" />
                <StatCard label="Total Billed" value={formatCurrency(data.kpis.totalBilled, sym)} sublabel={`Net Cashflow: ${formatCurrency(data.kpis.netBalance, sym)}`} icon={FileText} accent="indigo" />
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="card-elevated p-6">
                  <h2 className="text-base font-bold text-[#0b3d2e] mb-4">Monthly Billed vs Collected</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.monthlyTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e6eeea" />
                        <XAxis dataKey="month" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip />
                        <Bar dataKey="billed" fill="#c9972c" radius={[6, 6, 0, 0]} name="Billed" />
                        <Bar dataKey="collected" fill="#0f513c" radius={[6, 6, 0, 0]} name="Collected" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card-elevated p-6">
                  <h2 className="text-base font-bold text-[#0b3d2e] mb-4">Revenue by Program</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.revenueByCourse}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e6eeea" />
                        <XAxis dataKey="course" fontSize={11} />
                        <YAxis fontSize={12} />
                        <Tooltip />
                        <Bar dataKey="collected" fill="#0f513c" radius={[6, 6, 0, 0]} name="Collected" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === "invoices" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {["all", "pending", "partial", "overdue", "paid"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFilterStatus(st)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                        filterStatus === st
                          ? "bg-[#0f513c] text-white"
                          : "bg-white border border-[#dde5e1] text-[#53665e]"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={exportCsv} className="btn-outline !py-2 !text-xs">
                    <Download className="h-3.5 w-3.5" />
                    <span>{t("exportCsv")}</span>
                  </button>
                  <button type="button" onClick={() => setInvOpen(true)} className="btn-primary !py-2 !text-xs">
                    <Plus className="h-3.5 w-3.5" />
                    <span>Issue Invoice</span>
                  </button>
                </div>
              </div>

              <div className="card-elevated overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                      <tr>
                        <th className="px-4 py-3 text-start">Invoice #</th>
                        <th className="px-4 py-3 text-start">Student</th>
                        <th className="px-4 py-3 text-start">Month</th>
                        <th className="px-4 py-3 text-start">Total</th>
                        <th className="px-4 py-3 text-start">Paid</th>
                        <th className="px-4 py-3 text-start">Balance</th>
                        <th className="px-4 py-3 text-start">{t("status")}</th>
                        <th className="px-4 py-3 text-end">{t("actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0]">
                      {filteredInvoices.map((inv) => {
                        const bal = Math.max(0, Number(inv.total_amount) - Number(inv.paid_amount));
                        return (
                          <tr key={String(inv.id)} className="hover:bg-[#fafaf7]">
                            <td className="px-4 py-3 font-mono font-semibold text-[#0b3d2e]">{String(inv.invoice_number)}</td>
                            <td className="px-4 py-3 font-medium">{String(inv.student_name)}</td>
                            <td className="px-4 py-3 text-xs">{String(inv.billing_month)}</td>
                            <td className="px-4 py-3 font-semibold">{formatCurrency(Number(inv.total_amount), sym)}</td>
                            <td className="px-4 py-3 text-emerald-700 font-semibold">{formatCurrency(Number(inv.paid_amount), sym)}</td>
                            <td className="px-4 py-3 text-rose-700 font-semibold">{formatCurrency(bal, sym)}</td>
                            <td className="px-4 py-3"><StatusBadge status={String(inv.status)} /></td>
                            <td className="px-4 py-3 text-end">
                              {bal > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPayInvoice(inv);
                                    setPayForm((f) => ({ ...f, amount: String(bal) }));
                                  }}
                                  className="btn-primary !py-1 !px-2.5 !text-xs"
                                >
                                  Record Payment
                                </button>
                              ) : (
                                <span className="text-xs text-emerald-700 font-semibold">Settled</span>
                              )}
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

          {tab === "payments" && (
            <div className="card-elevated overflow-hidden">
              <div className="p-5 border-b border-[#dde5e1]">
                <h2 className="text-base font-bold text-[#0b3d2e]">Payment Receipts Ledger</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                    <tr>
                      <th className="px-4 py-3 text-start">Receipt #</th>
                      <th className="px-4 py-3 text-start">Invoice #</th>
                      <th className="px-4 py-3 text-start">Student</th>
                      <th className="px-4 py-3 text-start">Amount</th>
                      <th className="px-4 py-3 text-start">Method</th>
                      <th className="px-4 py-3 text-start">{t("date")}</th>
                      <th className="px-4 py-3 text-end">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef3f0]">
                    {data.payments.map((p) => (
                      <tr key={String(p.id)}>
                        <td className="px-4 py-3 font-mono font-semibold text-[#0b3d2e]">{String(p.receipt_number)}</td>
                        <td className="px-4 py-3 font-mono text-xs">{String(p.invoice_number)}</td>
                        <td className="px-4 py-3">{String(p.student_name)}</td>
                        <td className="px-4 py-3 font-bold text-emerald-700">{formatCurrency(Number(p.amount), sym)}</td>
                        <td className="px-4 py-3 text-xs capitalize">{String(p.payment_method).replace("_", " ")}</td>
                        <td className="px-4 py-3 text-xs">{formatDate(String(p.payment_date), lang)}</td>
                        <td className="px-4 py-3 text-end">
                          <button type="button" onClick={() => setReceiptView(p)} className="btn-outline !py-1 !px-2.5 !text-xs">
                            <Printer className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "expenses" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button type="button" onClick={() => setExpOpen(true)} className="btn-primary !py-2 !text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Record Expense</span>
                </button>
              </div>
              <div className="card-elevated overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
                      <tr>
                        <th className="px-4 py-3 text-start">{t("date")}</th>
                        <th className="px-4 py-3 text-start">Category</th>
                        <th className="px-4 py-3 text-start">Description</th>
                        <th className="px-4 py-3 text-start">Paid To</th>
                        <th className="px-4 py-3 text-start">Amount</th>
                        <th className="px-4 py-3 text-end">{t("actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef3f0]">
                      {data.expenses.map((ex) => (
                        <tr key={String(ex.id)}>
                          <td className="px-4 py-3 text-xs">{formatDate(String(ex.expense_date), lang)}</td>
                          <td className="px-4 py-3 capitalize font-medium">{String(ex.category)}</td>
                          <td className="px-4 py-3 font-semibold text-[#0b3d2e]">{String(ex.title)}</td>
                          <td className="px-4 py-3 text-xs text-[#53665e]">{String(ex.paid_to || "—")}</td>
                          <td className="px-4 py-3 font-bold text-rose-700">{formatCurrency(Number(ex.amount), sym)}</td>
                          <td className="px-4 py-3 text-end">
                            <button type="button" onClick={() => deleteExpense(Number(ex.id))} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "reports" && (
            <div className="card-elevated p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#0b3d2e]">Financial Summary Report</h2>
                  <p className="text-xs text-[#53665e]">Live centralized database figures</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={exportCsv} className="btn-outline !py-2 !text-xs">
                    <Download className="h-3.5 w-3.5" />
                    <span>{t("exportCsv")}</span>
                  </button>
                  <button type="button" onClick={() => window.print()} className="btn-primary !py-2 !text-xs no-print">
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print Report</span>
                  </button>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                <div className="rounded-xl bg-[#e7f3ee] p-5">
                  <p className="text-xs font-semibold text-[#0f513c] uppercase">Gross Tuition Collected</p>
                  <p className="text-2xl font-bold text-[#0b3d2e] mt-1">{formatCurrency(data.kpis.totalCollected, sym)}</p>
                </div>
                <div className="rounded-xl bg-rose-50 p-5">
                  <p className="text-xs font-semibold text-rose-700 uppercase">Operating Expenses</p>
                  <p className="text-2xl font-bold text-rose-800 mt-1">{formatCurrency(data.kpis.totalExpenses, sym)}</p>
                </div>
                <div className="rounded-xl bg-[#faf3e1] p-5">
                  <p className="text-xs font-semibold text-[#8a6510] uppercase">Net Balance</p>
                  <p className="text-2xl font-bold text-[#0b3d2e] mt-1">{formatCurrency(data.kpis.netBalance, sym)}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Invoice Modal */}
      <Modal open={invOpen} onClose={() => setInvOpen(false)} title="Issue Student Tuition Invoice">
        <form onSubmit={createInvoice} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Student *</label>
            <select required className="input-field" value={invForm.studentId} onChange={(e) => setInvForm({ ...invForm, studentId: e.target.value })}>
              <option value="">Select student...</option>
              {data?.students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.email})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Course</label>
            <select
              className="input-field"
              value={invForm.courseId}
              onChange={(e) => {
                const c = data?.courses.find((x) => String(x.id) === e.target.value);
                setInvForm({ ...invForm, courseId: e.target.value, amount: c ? String(c.monthly_fee) : invForm.amount });
              }}
            >
              <option value="">General tuition</option>
              {data?.courses.map((c) => <option key={c.id} value={c.id}>{c.title_en} ({formatCurrency(c.monthly_fee, sym)})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Billing Month *</label>
              <input type="month" required className="input-field" value={invForm.billingMonth} onChange={(e) => setInvForm({ ...invForm, billingMonth: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Due Date *</label>
              <input type="date" required className="input-field" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Amount ({sym}) *</label>
              <input type="number" step="0.01" required className="input-field" value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Discount ({sym})</label>
              <input type="number" step="0.01" min="0" className="input-field" value={invForm.discount} onChange={(e) => setInvForm({ ...invForm, discount: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setInvOpen(false)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Issue Invoice</button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal open={Boolean(payInvoice)} onClose={() => setPayInvoice(null)} title={`Record Payment — ${String(payInvoice?.invoice_number || "")}`}>
        <form onSubmit={recordPayment} className="space-y-4">
          <div className="rounded-xl bg-[#e7f3ee] p-3 text-xs text-[#0b3d2e]">
            Student: <strong>{String(payInvoice?.student_name || "")}</strong> • Remaining Balance:{" "}
            <strong>{formatCurrency(Math.max(0, Number(payInvoice?.total_amount || 0) - Number(payInvoice?.paid_amount || 0)), sym)}</strong>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Payment Amount ({sym}) *</label>
              <input type="number" step="0.01" required className="input-field" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Payment Date *</label>
              <input type="date" required className="input-field" value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Method *</label>
              <select className="input-field" value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="online">Online Payment</option>
                <option value="card">Credit / Debit Card</option>
                <option value="cash">Cash</option>
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">EasyPaisa</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Reference #</label>
              <input className="input-field" placeholder="Transaction ref" value={payForm.referenceNo} onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayInvoice(null)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Confirm & Generate Receipt</button>
          </div>
        </form>
      </Modal>

      {/* Add Expense Modal */}
      <Modal open={expOpen} onClose={() => setExpOpen(false)} title="Record Institutional Expense">
        <form onSubmit={createExpense} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Category *</label>
              <select className="input-field" value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}>
                <option value="salary">Faculty Salary / Stipend</option>
                <option value="hosting">Server & Domain Hosting</option>
                <option value="software">Software / Video Licenses</option>
                <option value="marketing">Marketing & Outreach</option>
                <option value="utilities">Utilities</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Date *</label>
              <input type="date" required className="input-field" value={expForm.expenseDate} onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">Title / Description *</label>
            <input required className="input-field" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Amount ({sym}) *</label>
              <input type="number" step="0.01" required className="input-field" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Paid To</label>
              <input className="input-field" value={expForm.paidTo} onChange={(e) => setExpForm({ ...expForm, paidTo: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExpOpen(false)} className="btn-outline">{t("cancel")}</button>
            <button type="submit" className="btn-primary">Save Expense</button>
          </div>
        </form>
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal open={Boolean(receiptView)} onClose={() => setReceiptView(null)} title="Official Payment Receipt">
        {receiptView && (
          <div className="space-y-4 print-only-card p-2">
            <div className="text-center border-b border-[#dde5e1] pb-4">
              <p className="text-xs font-bold uppercase tracking-widest text-[#c9972c]">Official Receipt</p>
              <h3 className="text-xl font-bold text-[#0b3d2e] mt-1">{data?.settings.institute_name_en}</h3>
              <p className="text-xs text-[#53665e]">{data?.settings.contact_email}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-[#53665e] text-xs block">Receipt #</span><strong className="font-mono">{String(receiptView.receipt_number)}</strong></div>
              <div><span className="text-[#53665e] text-xs block">Date</span><strong>{formatDate(String(receiptView.payment_date), lang)}</strong></div>
              <div><span className="text-[#53665e] text-xs block">Student</span><strong>{String(receiptView.student_name)}</strong></div>
              <div><span className="text-[#53665e] text-xs block">Invoice #</span><strong className="font-mono">{String(receiptView.invoice_number)}</strong></div>
              <div><span className="text-[#53665e] text-xs block">Method</span><strong className="capitalize">{String(receiptView.payment_method).replace("_", " ")}</strong></div>
              <div><span className="text-[#53665e] text-xs block">Reference</span><strong>{String(receiptView.reference_no || "—")}</strong></div>
            </div>
            <div className="rounded-xl bg-[#e7f3ee] p-4 flex items-center justify-between">
              <span className="font-bold text-[#0b3d2e]">Amount Received</span>
              <span className="text-2xl font-bold text-[#0f513c]">{formatCurrency(Number(receiptView.amount), sym)}</span>
            </div>
            <div className="flex justify-end gap-2 no-print pt-2">
              <button type="button" onClick={() => window.print()} className="btn-primary">
                <Printer className="h-4 w-4" />
                <span>{t("print")}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PortalShell>
  );
}
