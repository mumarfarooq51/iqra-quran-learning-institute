"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setMessage(data.message || "Reset instruction processed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7f5] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f513c] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
        <div className="card-elevated p-7 space-y-5">
          <BrandLogo variant="dark" compact />
          <div>
            <h1 className="text-xl font-bold text-[#0b3d2e]">Password Reset & Recovery</h1>
            <p className="text-xs text-[#53665e] mt-1">Enter your registered email address to request a secure reset token.</p>
          </div>
          {message ? (
            <div className="rounded-xl bg-[#e7f3ee] border border-[#b7d6c8] p-4 text-xs text-[#0b3d2e] flex gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#0f513c] shrink-0" />
              <span>{message}</span>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input-field" />
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? "Processing..." : "Request Password Reset"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
