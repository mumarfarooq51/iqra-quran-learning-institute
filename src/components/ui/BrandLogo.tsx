"use client";

import { useLanguage } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export function BrandLogo({
  variant = "dark",
  compact = false,
  className,
}: {
  variant?: "dark" | "light";
  compact?: boolean;
  className?: string;
}) {
  const { lang, t } = useLanguage();
  const isLight = variant === "light";

  return (
    <div className={cn("inline-flex items-center gap-3 select-none", className)}>
      <div
        className={cn(
          "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm",
          isLight
            ? "bg-white/10 ring-1 ring-[#c9972c]/50"
            : "bg-[#0b3d2e] ring-1 ring-[#c9972c]/40"
        )}
      >
        <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
          {/* 8-point geometric star */}
          <path
            d="M20 3 L24.2 12.2 L34 10 L30.8 19.5 L37 26 L27.5 27.8 L24 37 L20 29 L16 37 L12.5 27.8 L3 26 L9.2 19.5 L6 10 L15.8 12.2 Z"
            fill="none"
            stroke="#c9972c"
            strokeWidth="1.2"
            opacity="0.55"
          />
          {/* Open Quran */}
          <path
            d="M11 26 C14 24.5 17.5 24.5 20 26.5 C22.5 24.5 26 24.5 29 26 L29 16 C26 14.5 22.5 14.5 20 16.5 C17.5 14.5 14 14.5 11 16 Z"
            fill="none"
            stroke="#f3d27a"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <line x1="20" y1="16.5" x2="20" y2="26.5" stroke="#f3d27a" strokeWidth="1.4" />
          <circle cx="20" cy="11.5" r="1.7" fill="#f3d27a" />
        </svg>
      </div>
      <div className="min-w-0 leading-tight">
        <div
          className={cn(
            "font-bold tracking-tight truncate",
            compact ? "text-sm" : "text-sm sm:text-[15px]",
            isLight ? "text-white" : "text-[#0b3d2e]"
          )}
        >
          {compact ? t("brandShort") : t("brandName")}
        </div>
        {!compact && (
          <div
            className={cn(
              "text-[11px] font-medium truncate",
              isLight ? "text-[#e2b955]" : "text-[#0f513c]/75",
              lang === "en" ? "font-quranic tracking-wide" : ""
            )}
          >
            {lang === "en"
              ? "اقرا قرآن لرننگ انسٹیٹیوٹ"
              : lang === "ur"
                ? "IQRA QURAN LEARNING INSTITUTE"
                : "IQRA QURAN LEARNING INSTITUTE"}
          </div>
        )}
      </div>
    </div>
  );
}
