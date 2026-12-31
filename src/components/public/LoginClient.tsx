"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Mail, ArrowLeft, ShieldCheck, KeyRound, UserPlus } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";

export function LoginClient({ expired = false }: { expired?: boolean }) {
  const { lang, t, dir } = useLanguage();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [requires2fa, setRequires2fa] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    expired
      ? "Your session expired or the account could not be found on this serverless instance. Please sign in again."
      : null
  );

  // Clear stale cookie on expired session redirect to break any potential redirect loop
  useEffect(() => {
    if (expired) {
      fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    }
  }, [expired]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, totpCode: totpCode || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresTwoFactor) setRequires2fa(true);
        setError(data.error || "Invalid credentials.");
        return;
      }
      toast(`Welcome, ${data.user.fullName}`, "success");
      // Hard navigation guarantees fresh HttpOnly cookie is attached on the very first portal document request
      window.location.assign(data.redirectTo);
    } catch {
      setError("Unable to reach server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#f4f7f5]">
      <div className="hidden lg:flex lg:col-span-5 islamic-pattern text-white p-12 flex-col justify-between relative">
        <div>
          <Link href="/">
            <BrandLogo variant="light" />
          </Link>
        </div>
        <div className="space-y-5 max-w-md">
          <p className="font-quranic text-3xl text-[#f3d27a] leading-relaxed">
            ﴿ وَقُل رَّبِّ زِدْنِي عِلْمًا ﴾
          </p>
          <p className="text-sm text-[#e2b955] font-medium">
            “And say: My Lord, increase me in knowledge.” (Surah Ta-Ha, 20:114)
          </p>
          <h1 className="text-3xl font-bold leading-snug pt-2">
            {lang === "ur"
              ? "ہر صارف کے لیے محفوظ اور آزاد پورٹل لاگ ان"
              : lang === "ar"
                ? "بوابة دخول آمنة ومستقلة لكل مستخدم"
                : "Secure Independent Portal Access"}
          </h1>
          <p className="text-sm text-white/75 leading-relaxed">
            {lang === "ur"
              ? "اپنے ذاتی ای میل یا یوزرنیم اور پاس ورڈ سے لاگ ان کریں۔ نئے اکاؤنٹس صرف سپر ایڈمن کی منظوری کے بعد فعال ہوتے ہیں۔"
              : lang === "ar"
                ? "سجل الدخول ببريدك أو اسم المستخدم وكلمة المرور الخاصة بك. لا يتم تفعيل الحسابات الجديدة إلا بعد موافقة المدير العام."
                : "Sign in using your personal email or username and password. Only Super Admin-approved active accounts may access institutional portals."}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/65">
          <ShieldCheck className="h-4 w-4 text-[#e2b955]" />
          <span>Salted scrypt hashing • HttpOnly sessions • Optional 2FA</span>
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f513c] hover:underline"
            >
              <ArrowLeft className={`h-3.5 w-3.5 ${dir === "rtl" ? "rotate-180" : ""}`} />
              <span>{t("backToWebsite")}</span>
            </Link>
            <LanguageSwitcher variant="light" />
          </div>

          <div className="lg:hidden">
            <BrandLogo variant="dark" />
          </div>

          <div className="card-elevated p-7 sm:p-8 space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-[#0b3d2e]">{t("loginTitle")}</h2>
              <p className="text-xs sm:text-sm text-[#53665e] mt-1">
                {lang === "ur"
                  ? "اپنا ذاتی ای میل / یوزرنیم اور پاس ورڈ درج کریں۔"
                  : lang === "ar"
                    ? "أدخل بريدك الإلكتروني أو اسم المستخدم وكلمة المرور."
                    : "Enter your personal email or username and password."}
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#42554d] mb-1.5">
                  {lang === "ur" ? "ای میل یا یوزرنیم" : lang === "ar" ? "البريد الإلكتروني أو اسم المستخدم" : "Email or Username"}
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#53665e] absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com or username"
                    className="input-field !ps-10"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#42554d]">
                    {t("passwordLabel")}
                  </label>
                  <Link href="/forgot-password" className="text-[11px] font-semibold text-[#0f513c] hover:underline">
                    {lang === "ur" ? "پاس ورڈ بھول گئے؟" : lang === "ar" ? "نسيت كلمة المرور؟" : "Forgot password?"}
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#53665e] absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field !ps-10"
                    autoComplete="current-password"
                  />
                </div>
              </div>

              {requires2fa && (
                <div>
                  <label className="block text-xs font-semibold text-[#0b3d2e] mb-1.5">
                    Two-Factor Authentication Code (6 digits)
                  </label>
                  <div className="relative">
                    <KeyRound className="h-4 w-4 text-[#c9972c] absolute start-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder="123456"
                      className="input-field !ps-10 font-mono tracking-widest"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full !py-3 text-sm"
              >
                {loading ? "Signing in..." : t("signInBtn")}
              </button>
            </form>

            <div className="pt-4 border-t border-[#eef3f0] space-y-2.5 text-center text-xs text-[#53665e]">
              <p>
                {lang === "ur" ? "نیا صارف اکاؤنٹ درکار ہے؟" : lang === "ar" ? "ليس لديك حساب؟" : "Need an account?"}{" "}
                <Link href="/register" className="inline-flex items-center gap-1 font-bold text-[#0f513c] hover:underline">
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{lang === "ur" ? "رجسٹریشن کریں" : lang === "ar" ? "تسجيل حساب جديد" : "Register Account"}</span>
                </Link>
              </p>
              <p>
                {lang === "ur" ? "نئے طالب علم کے داخلے کے لیے:" : lang === "ar" ? "لتقديم طلب قبول طالب جديد:" : "Applying as a new student?"}{" "}
                <Link href="/admissions" className="font-semibold text-[#c9972c] hover:underline">
                  {t("applyNow")}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
