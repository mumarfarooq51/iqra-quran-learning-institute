"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, Ban, ShieldCheck, History, KeyRound } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/utils";

interface GovData {
  users: Array<Record<string, unknown>>;
  approvalHistory: Array<Record<string, unknown>>;
}

export function SecurityGovernancePanel({
  mode,
  currentUserId,
  onChanged,
}: {
  mode: "pending" | "approved" | "rejected" | "suspended" | "history" | "2fa";
  currentUserId: number;
  onChanged?: () => void;
}) {
  const { lang } = useLanguage();
  const { toast } = useToast();
  const [data, setData] = useState<GovData | null>(null);
  const [loading, setLoading] = useState(true);
  const [reasonModal, setReasonModal] = useState<{ user: Record<string, unknown>; action: "REJECT" | "SUSPEND" } | null>(null);
  const [reasonText, setReasonText] = useState("");

  // 2FA state
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [otpUri, setOtpUri] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, tfaRes] = await Promise.all([
        mode === "2fa" ? Promise.resolve(null) : fetch("/api/super-admin/users"),
        mode === "2fa" ? fetch("/api/super-admin/security/2fa") : Promise.resolve(null),
      ]);
      if (uRes && uRes.ok) setData(await uRes.json());
      if (tfaRes && tfaRes.ok) {
        const j = await tfaRes.json();
        setTwoFaEnabled(Boolean(j.enabled));
      }
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (userId: number, action: "APPROVE" | "REJECT" | "SUSPEND" | "ACTIVATE", reason?: string) => {
    const res = await fetch("/api/super-admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, action, reason }),
    });
    const out = await res.json();
    if (!res.ok) {
      toast(out.error || "Action failed.", "error");
      return;
    }
    toast(`Account ${action.toLowerCase()}d successfully.`, "success");
    setReasonModal(null);
    setReasonText("");
    load();
    onChanged?.();
  };

  if (mode === "2fa") {
    const startSetup = async () => {
      const res = await fetch("/api/super-admin/security/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setup" }),
      });
      const out = await res.json();
      if (res.ok) {
        setSetupSecret(out.secret);
        setOtpUri(out.otpAuthUri);
      }
    };
    const confirmEnable = async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await fetch("/api/super-admin/security/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enable", code: verifyCode }),
      });
      const out = await res.json();
      if (!res.ok) {
        toast(out.error || "Invalid code.", "error");
        return;
      }
      setTwoFaEnabled(true);
      setSetupSecret(null);
      setVerifyCode("");
      toast("Two-Factor Authentication enabled!", "success");
    };
    const disable2fa = async () => {
      const res = await fetch("/api/super-admin/security/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disable" }),
      });
      if (res.ok) {
        setTwoFaEnabled(false);
        toast("2FA disabled.", "info");
      }
    };

    return (
      <div className="card-elevated p-6 max-w-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-[#c9972c]" />
            <h2 className="text-base font-bold text-[#0b3d2e]">Super Admin Two-Factor Authentication (TOTP)</h2>
          </div>
          <StatusBadge status={twoFaEnabled ? "active" : "inactive"} label={twoFaEnabled ? "Enabled" : "Optional / Off"} />
        </div>
        <p className="text-xs text-[#53665e]">
          Protect the master owner account with a 6-digit authenticator app code (Google Authenticator, Authy, 1Password).
        </p>
        {twoFaEnabled ? (
          <button type="button" onClick={disable2fa} className="btn-outline !text-rose-700">Disable 2FA</button>
        ) : setupSecret ? (
          <form onSubmit={confirmEnable} className="space-y-3 rounded-xl bg-[#f4f7f5] p-4 border border-[#dde5e1]">
            <p className="text-xs font-semibold text-[#0b3d2e]">Add this key to your Authenticator app:</p>
            <code className="block bg-white px-3 py-2 rounded-lg border text-xs font-mono break-all select-all">{setupSecret}</code>
            {otpUri && <p className="text-[10px] text-[#53665e] break-all">{otpUri}</p>}
            <input
              required
              inputMode="numeric"
              maxLength={6}
              placeholder="Enter 6-digit verification code"
              className="input-field font-mono tracking-widest"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
            />
            <button type="submit" className="btn-primary !py-2 !text-xs">Verify & Enable 2FA</button>
          </form>
        ) : (
          <button type="button" onClick={startSetup} className="btn-primary !py-2 !text-xs">
            <ShieldCheck className="h-4 w-4" /> Setup Authenticator 2FA
          </button>
        )}
      </div>
    );
  }

  if (loading || !data) {
    return <div className="p-10 text-center text-sm text-[#53665e]">Loading...</div>;
  }

  if (mode === "history") {
    return (
      <div className="card-elevated overflow-hidden">
        <div className="p-5 border-b border-[#dde5e1] flex items-center gap-2">
          <History className="h-4 w-4 text-[#c9972c]" />
          <h2 className="text-base font-bold text-[#0b3d2e]">User Approval History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#f4f7f5] uppercase text-[#53665e]">
              <tr>
                <th className="px-4 py-3 text-start">Timestamp</th>
                <th className="px-4 py-3 text-start">User</th>
                <th className="px-4 py-3 text-start">Action</th>
                <th className="px-4 py-3 text-start">Administrator</th>
                <th className="px-4 py-3 text-start">Reason / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef3f0]">
              {data.approvalHistory.map((h) => (
                <tr key={String(h.id)}>
                  <td className="px-4 py-3 font-mono whitespace-nowrap">{String(h.created_at)}</td>
                  <td className="px-4 py-3">
                    <strong className="text-[#0b3d2e]">{String(h.user_name)}</strong>
                    <span className="block text-[#53665e]">{String(h.user_email)} ({String(h.user_role)})</span>
                  </td>
                  <td className="px-4 py-3 font-bold text-[#0f513c]">{String(h.action)}</td>
                  <td className="px-4 py-3">{String(h.actor_email || "Self-Registration")}</td>
                  <td className="px-4 py-3 text-[#53665e]">{String(h.reason || "—")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const targetStatus =
    mode === "pending"
      ? "PENDING_APPROVAL"
      : mode === "approved"
        ? "ACTIVE"
        : mode === "rejected"
          ? "REJECTED"
          : "SUSPENDED";

  const rows = data.users.filter((u) => (u.account_status || "ACTIVE") === targetStatus);
  const titles = {
    pending: "Pending User Registrations",
    approved: "Approved Active Users",
    rejected: "Rejected Registrations",
    suspended: "Suspended Accounts",
  };

  return (
    <div className="space-y-4">
      <div className="card-elevated overflow-hidden">
        <div className="p-5 border-b border-[#dde5e1] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0b3d2e]">{titles[mode]}</h2>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#e7f3ee] text-[#0b3d2e]">
            {rows.length} accounts
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#f4f7f5] text-xs uppercase text-[#53665e]">
              <tr>
                <th className="px-4 py-3 text-start">User</th>
                <th className="px-4 py-3 text-start">Username / Email</th>
                <th className="px-4 py-3 text-start">Role</th>
                <th className="px-4 py-3 text-start">Date</th>
                <th className="px-4 py-3 text-start">Notes / Reason</th>
                <th className="px-4 py-3 text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef3f0]">
              {rows.map((u) => (
                <tr key={String(u.id)}>
                  <td className="px-4 py-3 font-bold text-[#0b3d2e]">
                    {String(u.full_name)}
                    <span className="block text-xs font-normal text-[#53665e]">{String(u.phone || "")}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div>{String(u.email)}</div>
                    {Boolean(u.username) && <div className="font-mono text-[#0f513c]">@{String(u.username)}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#e7f3ee] text-[#0b3d2e] capitalize">
                      {String(u.role).replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">{formatDate(String(u.created_at), lang)}</td>
                  <td className="px-4 py-3 text-xs text-[#53665e] max-w-[200px]">{String(u.rejection_reason || "—")}</td>
                  <td className="px-4 py-3 text-end whitespace-nowrap">
                    <div className="inline-flex gap-1.5">
                      {mode === "pending" && (
                        <>
                          <button type="button" onClick={() => act(Number(u.id), "APPROVE")} className="btn-primary !py-1 !px-2.5 !text-xs">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button type="button" onClick={() => { setReasonModal({ user: u, action: "REJECT" }); setReasonText(""); }} className="btn-outline !py-1 !px-2.5 !text-xs !text-rose-700">
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {mode === "approved" && Number(u.id) !== currentUserId && (
                        <button type="button" onClick={() => { setReasonModal({ user: u, action: "SUSPEND" }); setReasonText(""); }} className="btn-outline !py-1 !px-2.5 !text-xs !text-amber-800">
                          <Ban className="h-3.5 w-3.5" /> Suspend
                        </button>
                      )}
                      {(mode === "rejected" || mode === "suspended") && (
                        <button type="button" onClick={() => act(Number(u.id), "ACTIVATE")} className="btn-primary !py-1 !px-2.5 !text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Activate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#53665e]">
                    No accounts in this queue.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={reasonModal?.action === "REJECT" ? "Reject User Registration" : "Suspend User Account"}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (reasonModal) act(Number(reasonModal.user.id), reasonModal.action, reasonText);
          }}
          className="space-y-4"
        >
          <p className="text-xs text-[#53665e]">
            Account: <strong>{String(reasonModal?.user.full_name || "")}</strong> ({String(reasonModal?.user.email || "")})
          </p>
          <div>
            <label className="block text-xs font-semibold text-[#42554d] mb-1">
              {reasonModal?.action === "REJECT" ? "Rejection Reason (Required) *" : "Suspension Reason"}
            </label>
            <textarea
              required={reasonModal?.action === "REJECT"}
              rows={3}
              className="input-field"
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Explain clearly for the audit log and user record..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReasonModal(null)} className="btn-outline">Cancel</button>
            <button type="submit" className="btn-primary !bg-rose-700 hover:!bg-rose-800">
              Confirm {reasonModal?.action === "REJECT" ? "Rejection" : "Suspension"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
