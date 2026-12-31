import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = "emerald",
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: "emerald" | "gold" | "sky" | "rose" | "indigo";
}) {
  const accentClasses = {
    emerald: "bg-[#e7f3ee] text-[#0f513c]",
    gold: "bg-[#faf3e1] text-[#a07314]",
    sky: "bg-sky-50 text-sky-700",
    rose: "bg-rose-50 text-rose-700",
    indigo: "bg-indigo-50 text-indigo-700",
  }[accent];

  return (
    <div className="card-elevated p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#53665e] truncate">
          {label}
        </p>
        <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#13211b] tracking-tight">
          {value}
        </p>
        {sublabel && (
          <p className="mt-1 text-xs text-[#53665e] truncate">{sublabel}</p>
        )}
      </div>
      <div className={cn("p-3 rounded-xl shrink-0", accentClasses)}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
