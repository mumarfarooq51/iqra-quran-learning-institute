"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageCircle, Send, RefreshCw, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/utils";

interface WaPublicConfig {
  phoneNumberId: string;
  businessAccountId: string;
  adminWhatsappNumber: string;
  templateName: string;
  templateLanguage: string;
  isEnabled: boolean;
  hasAccessToken: boolean;
  accessTokenMasked: string;
  hasWebhookToken: boolean;
}

export function WhatsAppPanel({ view }: { view: "settings" | "logs" }) {
  const { lang } = useLanguage();
  const { toast } = useToast();
  const [cfg, setCfg] = useState<WaPublicConfig | null>(null);
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({
    phoneNumberId: "",
    businessAccountId: "",
    accessToken: "",
    adminWhatsappNumber: "",
    templateName: "",
    templateLanguage: "en_US",
    webhookVerifyToken: "",
    isEnabled: false,
  });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/super-admin/whatsapp");
    if (res.ok) {
      const json = await res.json();
      setCfg(json.config);
      setLogs(json.logs || []);
      setForm({
        phoneNumberId: json.config.phoneNumberId || "",
        businessAccountId: json.config.businessAccountId || "",
        accessToken: "",
        adminWhatsappNumber: json.config.adminWhatsappNumber || "",
        templateName: json.config.templateName || "",
        templateLanguage: json.config.templateLanguage || "en_US",
        webhookVerifyToken: "",
        isEnabled: Boolean(json.config.isEnabled),
      });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/super-admin/whatsapp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        toast("Failed to save WhatsApp settings.", "error");
        return;
      }
      toast("WhatsApp Business API configuration saved securely (token encrypted).", "success");
      load();
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/super-admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test" }),
      });
      const out = await res.json();
      if (out.ok) {
        toast("Test notification accepted by WhatsApp Cloud API!", "success");
      } else {
        toast(out.error || "Test failed — check delivery logs.", "error");
      }
      load();
    } finally {
      setTesting(false);
    }
  };

  const retryLog = async (logId: number) => {
    const res = await fetch("/api/super-admin/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "retry", logId }),
    });
    const out = await res.json();
    if (out.ok) toast("Retry accepted by WhatsApp API!", "success");
    else toast(out.error || "Retry failed.", "error");
    load();
  };

  if (view === "logs") {
    return (
      <div className="card-elevated overflow-hidden">
        <div className="p-5 border-b border-[#dde5e1] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-700" />
            <h2 className="text-base font-bold text-[#0b3d2e]">WhatsApp Notification Delivery Logs</h2>
          </div>
          <button type="button" onClick={load} className="btn-outline !py-1.5 !px-3 !text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f4f7f5] uppercase text-[#53665e]">
              <tr>
                <th className="px-4 py-3 text-start">Date</th>
                <th className="px-4 py-3 text-start">Type</th>
                <th className="px-4 py-3 text-start">Recipient</th>
                <th className="px-4 py-3 text-start">Application</th>
                <th className="px-4 py-3 text-start">Status</th>
                <th className="px-4 py-3 text-start">Provider / Error</th>
                <th className="px-4 py-3 text-end">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef3f0]">
              {logs.map((l) => (
                <tr key={String(l.id)}>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDate(String(l.created_at), lang)}</td>
                  <td className="px-4 py-3 capitalize font-semibold">{String(l.notification_type).replace("_", " ")}</td>
                  <td className="px-4 py-3 font-mono">{String(l.recipient)}</td>
                  <td className="px-4 py-3">{l.application_no ? `${String(l.application_no)}` : "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={l.status === "sent" ? "approved" : l.status === "failed" ? "rejected" : "pending"}
                      label={String(l.status).toUpperCase()}
                    />
                  </td>
                  <td className="px-4 py-3 text-[#53665e] max-w-[260px]">
                    {l.status === "sent"
                      ? `Accepted (${String(l.provider_message_id || "ok")})`
                      : String(l.error_message || "Failed")}
                  </td>
                  <td className="px-4 py-3 text-end">
                    {l.status === "failed" && (
                      <button type="button" onClick={() => retryLog(Number(l.id))} className="btn-outline !py-1 !px-2.5 !text-xs">
                        <RefreshCw className="h-3 w-3" /> Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#53665e]">
                    No WhatsApp notifications logged yet. Submit an admission or click Test Notification.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="card-elevated p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef3f0] pb-4">
          <div>
            <h2 className="text-lg font-bold text-[#0b3d2e] flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-emerald-700" />
              <span>WhatsApp Business Cloud API Settings</span>
            </h2>
            <p className="text-xs text-[#53665e] mt-0.5 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#c9972c]" />
              <span>Access tokens are AES-256-GCM encrypted server-side and never exposed to browsers.</span>
            </p>
          </div>
          <StatusBadge status={cfg?.isEnabled ? "active" : "inactive"} label={cfg?.isEnabled ? "Active" : "Disabled"} />
        </div>

        <form onSubmit={saveConfig} className="space-y-4">
          <label className="flex items-center gap-2.5 text-sm font-bold text-[#0b3d2e] cursor-pointer">
            <input type="checkbox" checked={form.isEnabled} onChange={(e) => setForm({ ...form, isEnabled: e.target.checked })} />
            <span>Enable Automated WhatsApp Admin Notifications on Admission Submission</span>
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">WhatsApp Business Phone Number ID</label>
              <input className="input-field font-mono text-xs" value={form.phoneNumberId} onChange={(e) => setForm({ ...form, phoneNumberId: e.target.value })} placeholder="e.g. 109283746501234" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">WhatsApp Business Account ID (WABA)</label>
              <input className="input-field font-mono text-xs" value={form.businessAccountId} onChange={(e) => setForm({ ...form, businessAccountId: e.target.value })} placeholder="e.g. 102938475610293" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">
                API Access Token {cfg?.hasAccessToken ? `(Stored: ${cfg.accessTokenMasked})` : ""}
              </label>
              <input
                type="password"
                className="input-field font-mono text-xs"
                value={form.accessToken}
                onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
                placeholder={cfg?.hasAccessToken ? "Leave blank to keep existing token" : "Paste permanent Meta Cloud API token"}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Admin WhatsApp Number (International Format)</label>
              <input className="input-field font-mono text-xs" value={form.adminWhatsappNumber} onChange={(e) => setForm({ ...form, adminWhatsappNumber: e.target.value })} placeholder="e.g. 923001234567" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Approved Template Name (Optional)</label>
              <input className="input-field font-mono text-xs" value={form.templateName} onChange={(e) => setForm({ ...form, templateName: e.target.value })} placeholder="Leave empty for direct text message" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#42554d] mb-1">Template Language Code</label>
              <input className="input-field font-mono text-xs" value={form.templateLanguage} onChange={(e) => setForm({ ...form, templateLanguage: e.target.value })} placeholder="en_US" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#42554d] mb-1">
                Webhook Verify Token {cfg?.hasWebhookToken ? "(Configured ✓)" : ""} — Endpoint: <code>/api/webhooks/whatsapp</code>
              </label>
              <input className="input-field font-mono text-xs" value={form.webhookVerifyToken} onChange={(e) => setForm({ ...form, webhookVerifyToken: e.target.value })} placeholder="Enter custom webhook verification token" />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Saving..." : "Save WhatsApp Settings"}
            </button>
            <button type="button" disabled={testing} onClick={sendTest} className="btn-outline">
              <Send className="h-4 w-4" />
              <span>{testing ? "Sending Test..." : "Send Test Notification"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
