"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";

export default function RegisterPage() {
  const { lang, dir, t } = useLanguage();
  const { toast } = useToast();

  const [form, setForm] = useState({
    fullName: "",
    username: "",
    email: "",
    phone: "",
    gender: "Male",
    country: "",
    role: "student",
    password: "",
    confirmPassword: "",
    preferredLang: lang,
  });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      setDone(true);
      toast("Registration submitted — pending Super Admin approval!", "success");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7f5] flex flex-col justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f513c] hover:underline">
            <ArrowLeft className={`h-3.5 w-3.5 ${dir === "rtl" ? "rotate-180" : ""}`} />
            <span>{t("backToWebsite")}</span>
          </Link>
          <LanguageSwitcher variant="light" />
        </div>

        <div className="card-elevated p-6 sm:p-8">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#eef3f0] pb-4">
            <BrandLogo variant="dark" compact />
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-[#faf3e1] text-[#8a6510] border border-[#ebd49c]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Super Admin Approval Required</span>
            </span>
          </div>

          {done ? (
            <div className="py-8 text-center space-y-4">
              <div className="mx-auto h-14 w-14 rounded-full bg-[#e7f3ee] text-[#0f513c] flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h1 className="text-2xl font-bold text-[#0b3d2e]">
                {lang === "ur" ? "درخواست موصول ہو گئی — منظوری زیرِ التوا" : lang === "ar" ? "تم استلام الطلب — قيد المراجعة" : "Registration Pending Approval"}
              </h1>
              <p className="text-sm text-[#53665e] max-w-md mx-auto">
                Your account has been saved with status <strong>PENDING_APPROVAL</strong>. For security, you can log in only after the Super Admin reviews and approves your account.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <Link href="/login" className="btn-primary">Go to Login</Link>
                <Link href="/" className="btn-outline">Home</Link>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <h1 className="text-xl font-bold text-[#0b3d2e]">
                  {lang === "ur" ? "نیا صارف اکاؤنٹ رجسٹر کریں" : lang === "ar" ? "تسجيل حساب مستخدم جديد" : "Create Your Individual Account"}
                </h1>
                <p className="text-xs text-[#53665e] mt-1">
                  Privileged accounts (Super Admin / Admin) cannot be created through public registration.
                </p>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Full Name *</label>
                  <input required className="input-field" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Account Type *</label>
                  <select required className="input-field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="parent">Parent / Guardian</option>
                    <option value="accountant">Accountant</option>
                    <option value="librarian">Librarian</option>
                    <option value="department_head">Department Head</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Unique Username *</label>
                  <input required className="input-field" placeholder="e.g. ahmad.raza" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Unique Email *</label>
                  <input type="email" required className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Phone / WhatsApp *</label>
                  <input required className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Gender</label>
                  <select className="input-field" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Country</label>
                  <input className="input-field" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Password (min 8 chars) *</label>
                  <input type="password" required minLength={8} className="input-field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Confirm Password *</label>
                  <input type="password" required minLength={8} className="input-field" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
                {submitting ? "Submitting..." : "Submit Registration for Approval"}
              </button>

              <p className="text-center text-xs text-[#53665e]">
                Already approved? <Link href="/login" className="font-bold text-[#0f513c] hover:underline">Sign In</Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
