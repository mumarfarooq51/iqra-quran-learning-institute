"use client";

import { useEffect, useState } from "react";
import { KeyRound, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import type { SessionUser } from "@/types";

export function SuperAdminAccountCard({
  onUserUpdated,
}: {
  onUserUpdated?: (user: SessionUser) => void;
}) {
  const { lang } = useLanguage();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    username: "",
    newPassword: "",
    confirmPassword: "",
    currentPassword: "",
  });

  useEffect(() => {
    let active = true;
    fetch("/api/super-admin/account", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const json = await res.json();
        if (active && json.account) {
          setForm((prev) => ({
            ...prev,
            fullName: json.account.fullName || "",
            email: json.account.email || "",
            username: json.account.username || "",
          }));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.newPassword && form.newPassword.length < 8) {
      toast(
        lang === "ur"
          ? "نیا پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔"
          : lang === "ar"
            ? "يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل."
            : "New password must be at least 8 characters.",
        "error"
      );
      return;
    }
    if (form.newPassword && form.newPassword !== form.confirmPassword) {
      toast(
        lang === "ur"
          ? "نیا پاس ورڈ اور تصدیقی پاس ورڈ ایک جیسے نہیں ہیں۔"
          : lang === "ar"
            ? "كلمة المرور الجديدة وتأكيدها غير متطابقين."
            : "New password and confirmation do not match.",
        "error"
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/super-admin/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(out.error || "Failed to update account credentials.", "error");
        return;
      }

      setForm((prev) => ({
        ...prev,
        fullName: out.user?.fullName ?? prev.fullName,
        email: out.user?.email ?? prev.email,
        username: out.user?.username ?? prev.username,
        newPassword: "",
        confirmPassword: "",
        currentPassword: "",
      }));

      if (out.user && onUserUpdated) {
        onUserUpdated({
          id: out.user.id,
          email: out.user.email,
          fullName: out.user.fullName,
          role: out.user.role,
          preferredLang: out.user.preferredLang,
          avatarInitials: out.user.avatarInitials,
        });
      }

      toast(
        lang === "ur"
          ? "سپر ایڈمن لاگ ان اور پاس ورڈ کامیابی سے اپڈیٹ ہو گئے!"
          : lang === "ar"
            ? "تم تحديث بيانات دخول المدير العام بنجاح!"
            : out.passwordChanged
              ? "Super Admin login & password updated successfully!"
              : "Super Admin account details updated successfully!",
        "success"
      );
    } catch {
      toast("Network error while updating account credentials.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card-elevated p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#eef3f0] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#e7f3ee] text-[#0b3d2e] flex items-center justify-center shrink-0">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0b3d2e]">
              {lang === "ur"
                ? "سپر ایڈمن لاگ ان اور پاس ورڈ"
                : lang === "ar"
                  ? "بيانات دخول وكلمة مرور المدير العام"
                  : "Super Admin Login & Password"}
            </h2>
            <p className="text-xs text-[#53665e]">
              {lang === "ur"
                ? "اپنا نام، لاگ ان ای میل، یوزرنیم یا پاس ورڈ تبدیل کریں۔"
                : lang === "ar"
                  ? "تغيير الاسم أو البريد الإلكتروني أو اسم المستخدم أو كلمة المرور."
                  : "Update your display name, login email, optional username, or password."}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#fdf6e2] text-[#8a6510] self-start sm:self-center">
          <ShieldCheck className="h-3.5 w-3.5" />
          {lang === "ur" ? "موجودہ پاس ورڈ ضروری ہے" : lang === "ar" ? "يتطلب كلمة المرور الحالية" : "Current password required"}
        </span>
      </div>

      {loading ? (
        <div className="py-6 text-sm text-[#53665e]">Loading account details...</div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#42554d] mb-1">
                {lang === "ur" ? "مکمل نام" : lang === "ar" ? "الاسم الكامل" : "Full Name"}
              </label>
              <input
                required
                className="input-field"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Molana Ali Haider"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">
                {lang === "ur" ? "لاگ ان ای میل *" : lang === "ar" ? "البريد الإلكتروني للدخول *" : "Login Email *"}
              </label>
              <input
                type="email"
                required
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="superadmin@iqraquran.edu"
                autoComplete="email"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">
                {lang === "ur"
                  ? "یوزرنیم (اختیاری)"
                  : lang === "ar"
                    ? "اسم المستخدم (اختياري)"
                    : "Login Username (Optional)"}
              </label>
              <input
                type="text"
                className="input-field"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="e.g. alihaider"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">
                {lang === "ur"
                  ? "نیا پاس ورڈ (تبدیل نہ کرنا ہو تو خالی چھوڑیں)"
                  : lang === "ar"
                    ? "كلمة المرور الجديدة (اتركها فارغة للإبقاء على الحالية)"
                    : "New Password (leave blank to keep current)"}
              </label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  className="input-field !pe-10"
                  value={form.newPassword}
                  onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                  placeholder="Min 8 characters"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="p-1.5 text-[#53665e] hover:text-[#0b3d2e] absolute end-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  aria-label="Toggle new password visibility"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">
                {lang === "ur"
                  ? "نئے پاس ورڈ کی تصدیق"
                  : lang === "ar"
                    ? "تأكيد كلمة المرور الجديدة"
                    : "Confirm New Password"}
              </label>
              <input
                type={showNew ? "text" : "password"}
                className="input-field"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                required={Boolean(form.newPassword)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
              />
            </div>

            <div className="sm:col-span-2 pt-2 border-t border-[#eef3f0]">
              <label className="block text-xs font-semibold text-[#0b3d2e] mb-1">
                {lang === "ur"
                  ? "موجودہ پاس ورڈ (تبدیلیاں محفوظ کرنے کے لیے ضروری) *"
                  : lang === "ar"
                    ? "كلمة المرور الحالية (مطلوبة لحفظ التغييرات) *"
                    : "Current Password (required to confirm changes) *"}
              </label>
              <div className="relative max-w-md">
                <input
                  type={showCurrent ? "text" : "password"}
                  required
                  className="input-field !pe-10"
                  value={form.currentPassword}
                  onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                  placeholder="Enter your current password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="p-1.5 text-[#53665e] hover:text-[#0b3d2e] absolute end-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  aria-label="Toggle current password visibility"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
              {saving
                ? lang === "ur"
                  ? "محفوظ ہو رہا ہے..."
                  : lang === "ar"
                    ? "جارٍ الحفظ..."
                    : "Updating..."
                : lang === "ur"
                  ? "لاگ ان اور پاس ورڈ اپڈیٹ کریں"
                  : lang === "ar"
                    ? "تحديث بيانات الدخول"
                    : "Update Login & Password"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
