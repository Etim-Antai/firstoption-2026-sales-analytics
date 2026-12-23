import React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  delta?: number | null;
  deltaLabel?: string;
  icon: React.ReactNode;
  accent?: "topaz" | "navy" | "teal" | "amber";
}

const ACCENT_MAP = {
  topaz: {
    bar: "bg-topaz-500",
    iconBg: "bg-topaz-50 text-topaz-600",
  },
  navy: {
    bar: "bg-navy-800",
    iconBg: "bg-navy-50 text-navy-800",
  },
  teal: {
    bar: "bg-teal-600",
    iconBg: "bg-teal-50 text-teal-700",
  },
  amber: {
    bar: "bg-amber-500",
    iconBg: "bg-amber-50 text-amber-700",
  },
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  delta,
  deltaLabel,
  icon,
  accent = "topaz",
}) => {
  const styles = ACCENT_MAP[accent];
  const hasDelta = delta !== undefined && delta !== null && !Number.isNaN(delta);
  const isPositive = hasDelta && delta! > 0;
  const isNegative = hasDelta && delta! < 0;

  return (
    <div className="fo-card group relative overflow-hidden p-5 transition hover:border-topaz-200 hover:shadow-md">
      <div className={`absolute inset-x-0 top-0 h-[3px] ${styles.bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="tabular-nums mt-2 truncate text-2xl font-bold tracking-tight text-navy-900">
            {value}
          </p>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${styles.iconBg}`}>
          {icon}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {hasDelta ? (
          <span
            className={`tabular-nums inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${
              isPositive
                ? "bg-emerald-50 text-emerald-700"
                : isNegative
                ? "bg-rose-50 text-rose-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {isPositive ? (
              <ArrowUpRight className="h-3.5 w-3.5" />
            ) : isNegative ? (
              <ArrowDownRight className="h-3.5 w-3.5" />
            ) : (
              <Minus className="h-3.5 w-3.5" />
            )}
            {Math.abs(delta!).toFixed(1)}%
          </span>
        ) : null}
        {(deltaLabel || subtitle) && (
          <span className="truncate text-slate-500">{deltaLabel || subtitle}</span>
        )}
      </div>
    </div>
  );
};
