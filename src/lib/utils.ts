import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Language } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "IQ";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatCurrency(amount: number, symbol = "Rs"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const trimmed = symbol.trim();
  const needsSpace = /^[A-Za-z]{2,}$/.test(trimmed) || /^(ر\.س|د\.إ)/.test(trimmed);
  const formatted = safe.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${trimmed}${needsSpace ? " " : ""}${formatted}`;
}

const MONTH_NAMES: Record<Language, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ur: ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"],
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
};

export function formatDate(dateStr: string | null | undefined, lang: Language = "en"): string {
  if (!dateStr) return "—";
  // Deterministic UTC parsing (prevents SSR/client timezone & ICU hydration mismatches)
  const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const year = m[1];
    const monthIdx = Math.max(0, Math.min(11, parseInt(m[2], 10) - 1));
    const day = parseInt(m[3], 10);
    const monthName = MONTH_NAMES[lang]?.[monthIdx] || MONTH_NAMES.en[monthIdx];
    return `${day} ${monthName} ${year}`;
  }
  const iso = dateStr.includes("T") ? dateStr : dateStr.replace(" ", "T") + "Z";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return dateStr;
  const monthName = MONTH_NAMES[lang]?.[d.getUTCMonth()] || MONTH_NAMES.en[d.getUTCMonth()];
  return `${d.getUTCDate()} ${monthName} ${d.getUTCFullYear()}`;
}

export function pickLang(
  lang: Language,
  obj: { en?: string | null; ur?: string | null; ar?: string | null }
): string {
  return (obj[lang] || obj.en || obj.ur || obj.ar || "").toString();
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
