"use client";

import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";

const STYLES: Record<string, string> = {
  present: "bg-emerald-50 text-emerald-700 border-emerald-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  excellent: "bg-emerald-50 text-emerald-700 border-emerald-200",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  graded: "bg-emerald-50 text-emerald-700 border-emerald-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  good: "bg-sky-50 text-sky-700 border-sky-200",
  excused: "bg-sky-50 text-sky-700 border-sky-200",
  submitted: "bg-sky-50 text-sky-700 border-sky-200",
  in_progress: "bg-sky-50 text-sky-700 border-sky-200",
  late: "bg-amber-50 text-amber-800 border-amber-200",
  partial: "bg-amber-50 text-amber-800 border-amber-200",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  needs_practice: "bg-amber-50 text-amber-800 border-amber-200",
  new: "bg-amber-50 text-amber-800 border-amber-200",
  absent: "bg-rose-50 text-rose-700 border-rose-200",
  overdue: "bg-rose-50 text-rose-700 border-rose-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  repeat: "bg-rose-50 text-rose-700 border-rose-200",
  inactive: "bg-slate-100 text-slate-600 border-slate-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
  resubmit: "bg-orange-50 text-orange-700 border-orange-200",
  sabaq: "bg-[#e7f3ee] text-[#0b3d2e] border-[#b7d6c8]",
  sabqi: "bg-[#faf3e1] text-[#8a6510] border-[#ebd49c]",
  manzil: "bg-indigo-50 text-indigo-700 border-indigo-200",
  qaida: "bg-teal-50 text-teal-700 border-teal-200",
  nazra: "bg-emerald-50 text-emerald-700 border-emerald-200",
  tajweed: "bg-purple-50 text-purple-700 border-purple-200",
};

const TRANSLATABLE = new Set([
  "present",
  "absent",
  "late",
  "excused",
  "paid",
  "partial",
  "pending",
  "overdue",
  "approved",
  "rejected",
  "excellent",
  "good",
  "needs_practice",
  "repeat",
  "active",
  "inactive",
  "graded",
  "submitted",
]);

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const { t } = useLanguage();
  const key = status.toLowerCase();
  const display =
    label ||
    (TRANSLATABLE.has(key)
      ? t(key as TranslationKey)
      : key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));

  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap",
        STYLES[key] || "bg-slate-100 text-slate-700 border-slate-200",
        className
      )}
    >
      {display}
    </span>
  );
}
