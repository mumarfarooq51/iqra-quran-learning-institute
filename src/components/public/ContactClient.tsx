"use client";

import { useState } from "react";
import { Mail, Phone, MapPin, Clock, CheckCircle2 } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { pickLang } from "@/lib/utils";
import type { InstitutionSettings, SessionUser } from "@/types";

export function ContactClient({
  user,
  settings,
}: {
  user: SessionUser | null;
  settings: InstitutionSettings;
}) {
  const { lang, t } = useLanguage();
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Failed to send message.", "error");
        return;
      }
      setSent(true);
      toast("Message received! Our team will respond shortly.", "success");
    } catch {
      toast("Network error.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader user={user} />

      <section className="islamic-pattern text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#e2b955]">
            Global Support Desk
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">{t("navContact")}</h1>
          <p className="text-white/80 max-w-2xl mt-2">
            Have questions about courses, sibling concessions, teacher timings, or portal access? Send us a message directly.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-5">
          <div className="card-elevated p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#0b3d2e]">Institute Contact Information</h2>
            <div className="space-y-4 text-sm text-[#42554d]">
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-[#c9972c] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#0b3d2e]">Email</p>
                  <p>{settings.contact_email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-[#0f513c] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#0b3d2e]">Phone / WhatsApp</p>
                  <p dir="ltr">{settings.contact_phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-[#c9972c] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#0b3d2e]">Campus</p>
                  <p>
                    {pickLang(lang, {
                      en: settings.address_en,
                      ur: settings.address_ur,
                      ar: settings.address_ar,
                    })}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-[#0f513c] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#0b3d2e]">Operating Hours</p>
                  <p>Mon–Sun • 24/7 Global Class Zones ({settings.timezone})</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 card-elevated p-6 sm:p-8">
          {sent ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="h-12 w-12 text-[#0f513c] mx-auto" />
              <h3 className="text-xl font-bold text-[#0b3d2e]">Inquiry Submitted!</h3>
              <p className="text-sm text-[#53665e]">
                Your message is now visible in our Admin Inquiry Inbox. We typically respond within 24 hours.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setForm({ name: "", email: "", phone: "", subject: "", message: "" });
                }}
                className="btn-outline mt-3"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <h2 className="text-lg font-bold text-[#0b3d2e] mb-2">Send an Inquiry</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1.5">Full Name *</label>
                  <input required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1.5">Email *</label>
                  <input type="email" required className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1.5">Phone / WhatsApp</label>
                  <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1.5">Subject *</label>
                  <input required className="input-field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#42554d] mb-1.5">Message *</label>
                <textarea required rows={4} minLength={10} className="input-field" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              </div>
              <button type="submit" disabled={sending} className="btn-primary !px-7">
                {sending ? "Sending..." : t("submit")}
              </button>
            </form>
          )}
        </div>
      </main>

      <PublicFooter settings={settings} />
    </div>
  );
}
