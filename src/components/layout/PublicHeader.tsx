"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogIn, LayoutDashboard } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { useLanguage } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { ROLE_HOME, type SessionUser } from "@/types";

export function PublicHeader({ user }: { user?: SessionUser | null }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const navLinks = [
    { href: "/", label: t("navHome") },
    { href: "/courses", label: t("navCourses") },
    { href: "/about", label: t("navAbout") },
    { href: "/faculty", label: t("navFaculty") },
    { href: "/admissions", label: t("navAdmissions") },
    { href: "/contact", label: t("navContact") },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#dde5e1]/90 bg-white/95 backdrop-blur-md no-print">
      {/* Subtle top emerald ribbon */}
      <div className="bg-[#0b3d2e] text-white text-xs py-1.5 px-4 hidden sm:block">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <span className="font-quranic text-[#e2b955] text-sm tracking-wide">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </span>
          <span className="text-white/85 truncate">{t("heroBadge")}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-3">
        <Link href="/" className="shrink-0">
          <BrandLogo variant="dark" />
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {navLinks.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-[#e7f3ee] text-[#0b3d2e] font-semibold"
                    : "text-[#42554d] hover:bg-[#f2f6f4] hover:text-[#0f513c]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <LanguageSwitcher variant="light" />
          {user ? (
            <Link href={ROLE_HOME[user.role]} className="btn-primary !py-2 !px-4 text-xs sm:text-sm">
              <LayoutDashboard className="h-4 w-4" />
              <span>{t("navDashboard")}</span>
            </Link>
          ) : (
            <Link href="/login" className="btn-primary !py-2 !px-4 text-xs sm:text-sm">
              <LogIn className="h-4 w-4" />
              <span>{t("navLogin")}</span>
            </Link>
          )}
        </div>

        <button
          type="button"
          className="lg:hidden p-2 rounded-lg border border-[#dde5e1] text-[#0f513c] hover:bg-[#e7f3ee] cursor-pointer"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="lg:hidden border-t border-[#dde5e1] bg-white px-4 py-4 space-y-3 shadow-lg">
          <div className="flex items-center justify-between pb-2 border-b border-[#eef3f0]">
            <LanguageSwitcher variant="light" />
          </div>
          <nav className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "px-3 py-2.5 rounded-lg text-sm font-medium",
                    active
                      ? "bg-[#e7f3ee] text-[#0b3d2e] font-semibold"
                      : "text-[#42554d] hover:bg-[#f2f6f4]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="pt-2 border-t border-[#eef3f0] flex flex-col gap-2">
            {user ? (
              <Link
                href={ROLE_HOME[user.role]}
                onClick={() => setOpen(false)}
                className="btn-primary w-full"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>{t("navDashboard")}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="btn-primary w-full"
              >
                <LogIn className="h-4 w-4" />
                <span>{t("navLogin")}</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
