"use client";

import { Globe } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import type { Language } from "@/types";
import { cn } from "@/lib/utils";

const LANG_OPTIONS: Array<{ code: Language; label: string; short: string }> = [
  { code: "en", label: "English", short: "EN" },
  { code: "ur", label: "اردو", short: "اردو" },
  { code: "ar", label: "العربية", short: "عربي" },
];

export function LanguageSwitcher({
  variant = "light",
  className,
}: {
  variant?: "light" | "dark";
  className?: string;
}) {
  const { lang, setLang } = useLanguage();
  const isDark = variant === "dark";

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-lg p-0.5 border text-xs font-semibold",
        isDark
          ? "bg-white/10 border-white/15 text-white"
          : "bg-[#f2f6f4] border-[#d3dfd9] text-[#13211b]",
        className
      )}
      role="group"
      aria-label="Language selector"
    >
      <Globe
        className={cn(
          "h-3.5 w-3.5 mx-1.5 shrink-0 hidden sm:block",
          isDark ? "text-[#e2b955]" : "text-[#0f513c]"
        )}
      />
      {LANG_OPTIONS.map((opt) => (
        <button
          key={opt.code}
          type="button"
          onClick={() => setLang(opt.code)}
          className={cn(
            "px-2 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap",
            lang === opt.code
              ? isDark
                ? "bg-[#c9972c] text-[#0b3d2e] shadow-xs"
                : "bg-[#0f513c] text-white shadow-xs"
              : isDark
                ? "text-white/80 hover:text-white"
                : "text-[#53665e] hover:text-[#0f513c]"
          )}
        >
          {opt.short}
        </button>
      ))}
    </div>
  );
}
