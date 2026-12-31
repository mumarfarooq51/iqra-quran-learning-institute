"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      setMsg({ text: data.message || data.error || "Done.", ok: res.ok });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7f5] flex items-center justify-center p-4">
      <div className="w-full max-w-md card-elevated p-7 space-y-5">
        <BrandLogo variant="dark" compact />
        <h1 className="text-xl font-bold text-[#0b3d2e]">Set New Password</h1>
        {msg && (
          <div className={`rounded-xl p-3 text-xs font-medium ${msg.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"}`}>
            {msg.text}
          </div>
        )}
        <form onSubmit={onSubmit} className="space-y-3">
          <input required placeholder="Reset Token" className="input-field font-mono text-xs" value={token} onChange={(e) => setToken(e.target.value)} />
          <input required type="password" minLength={8} placeholder="New Password (min 8 chars)" className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Updating..." : "Reset Password"}
          </button>
        </form>
        <Link href="/login" className="block text-center text-xs font-semibold text-[#0f513c] hover:underline">Back to Sign In</Link>
      </div>
    </div>
  );
}
