"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  Menu,
  X,
  ExternalLink,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { useLanguage } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, type SessionUser } from "@/types";

export interface PortalNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function PortalShell({
  user,
  navItems,
  activeTab,
  onSelectTab,
  title,
  subtitle,
  headerActions,
  children,
}: {
  user: SessionUser;
  navItems: PortalNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const roleLabel = ROLE_LABELS[user.role]?.[lang] || user.role;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0b3d2e] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-2">
        <Link href="/" className="min-w-0">
          <BrandLogo variant="light" compact />
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role indicator */}
      <div className="px-5 py-3.5 border-b border-white/10 bg-white/5">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-[#c9972c] text-[#0b3d2e] font-bold text-xs flex items-center justify-center shrink-0">
            {user.avatarInitials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{user.fullName}</p>
            <p className="text-[11px] font-medium text-[#e2b955] truncate">
              {roleLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setSidebarOpen(false);
              }}
              className={cn(
                "w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer text-start",
                active
                  ? "bg-[#c9972c] text-[#0b3d2e] font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white"
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === "number" && item.badge > 0 && (
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[11px] font-bold",
                    active
                      ? "bg-[#0b3d2e] text-[#e2b955]"
                      : "bg-[#c9972c]/25 text-[#f3d27a]"
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom links */}
      <div className="p-3 border-t border-white/10 space-y-1.5">
        <Link
          href="/"
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium text-white/75 hover:text-white hover:bg-white/10 transition-colors"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>{t("backToWebsite")}</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{t("logout")}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f7f5]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print border-e border-white/10">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="fixed inset-0 bg-[#0b3d2e]/50 backdrop-blur-xs" />
          <div
            className="relative w-72 max-w-[82vw] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#dde5e1] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#dde5e1] text-[#0f513c] hover:bg-[#e7f3ee] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#0b3d2e] truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[11px] sm:text-xs text-[#53665e] truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerActions}
            <LanguageSwitcher variant="light" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
