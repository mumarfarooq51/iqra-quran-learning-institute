"use client";

import { Activity, Bell } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { formatDate } from "@/lib/utils";

interface ActivityItem {
  id: number | string;
  action?: string;
  details?: string;
  title?: string;
  body?: string;
  created_at?: string;
}

export function ActivityFeed({
  activities = [],
  notifications = [],
  title,
}: {
  activities?: ActivityItem[];
  notifications?: ActivityItem[];
  title?: string;
}) {
  const { lang } = useLanguage();
  const heading =
    title ||
    (lang === "ur"
      ? "میری حالیہ سرگرمیاں اور اطلاعات"
      : lang === "ar"
        ? "أنشطتي الأخيرة والإشعارات"
        : "My Recent Activities & Notifications");

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="card-elevated p-6 space-y-3">
        <h2 className="text-base font-bold text-[#0b3d2e] flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#0f513c]" />
          <span>{heading}</span>
        </h2>
        <div className="space-y-2.5">
          {activities.slice(0, 6).map((item) => (
            <div
              key={String(item.id)}
              className="rounded-xl border border-[#e6eeea] bg-[#fafaf7] px-3.5 py-2.5 text-xs flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="font-bold text-[#0b3d2e] font-mono text-[11px]">
                  {String(item.action || "ACTIVITY")}
                </p>
                <p className="text-[#42554d] mt-0.5">{String(item.details || "")}</p>
              </div>
              <span className="text-[10px] text-[#53665e] whitespace-nowrap">
                {formatDate(item.created_at, lang)}
              </span>
            </div>
          ))}
          {activities.length === 0 && (
            <p className="text-xs text-[#53665e] py-2">
              {lang === "ur"
                ? "ابھی تک کوئی سرگرمی ریکارڈ نہیں ہوئی۔"
                : lang === "ar"
                  ? "لا توجد أنشطة مسجلة بعد."
                  : "No personal activity logged yet."}
            </p>
          )}
        </div>
      </div>

      <div className="card-elevated p-6 space-y-3">
        <h2 className="text-base font-bold text-[#0b3d2e] flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#c9972c]" />
          <span>
            {lang === "ur" ? "ذاتی اطلاعات" : lang === "ar" ? "إشعاراتي" : "Account Notifications"}
          </span>
        </h2>
        <div className="space-y-2.5">
          {notifications.slice(0, 6).map((n) => (
            <div
              key={String(n.id)}
              className="rounded-xl border border-[#e6eeea] bg-[#fffdf8] px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-[#0b3d2e]">{String(n.title || "Notification")}</p>
                <span className="text-[10px] text-[#53665e] whitespace-nowrap">
                  {formatDate(n.created_at, lang)}
                </span>
              </div>
              <p className="text-[#53665e] mt-0.5">{String(n.body || "")}</p>
            </div>
          ))}
          {notifications.length === 0 && (
            <p className="text-xs text-[#53665e] py-2">
              {lang === "ur"
                ? "کوئی نئی اطلاع نہیں ہے۔"
                : lang === "ar"
                  ? "لا توجد إشعارات جديدة."
                  : "You're all caught up — no notifications."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
