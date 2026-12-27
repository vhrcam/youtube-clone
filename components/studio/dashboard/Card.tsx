import { Icon } from "@/components/icons";
import type { Trend } from "@/lib/dashboard";

export default function Card({ title, end, children }: { title: string; end?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-studio-border p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg leading-7 font-bold">{title}</h2>
        {end}
      </div>
      {children}
    </section>
  );
}

const TRENDS = {
  up: { label: "Higher than usual", color: "bg-[#2ba640]", d: "M8 3.5 12.2 7.7l-.9.9L8.65 5.95V12.4h-1.3V5.95L4.7 8.6l-.9-.9L8 3.5Z" },
  same: { label: "About the same as usual", color: "bg-muted", d: "m6.9 11.3-3-3 .9-.9 2.1 2.1 4.3-4.3.9.9-5.2 5.2Z" },
  down: { label: "Lower than usual", color: "bg-muted", d: "M8 12.5 3.8 8.3l.9-.9 2.65 2.65V3.6h1.3v6.45L11.3 7.4l.9.9L8 12.5Z" },
};

export function TrendMark({ trend }: { trend: Trend }) {
  const { label, color, d } = TRENDS[trend];
  return (
    <span title={label} role="img" aria-label={label} className={`flex size-4 shrink-0 items-center justify-center rounded-full text-studio-bg ${color}`}>
      <svg viewBox="0 0 16 16" width={16} height={16} fill="currentColor" aria-hidden>
        <path d={d} />
      </svg>
    </span>
  );
}

export function Row({ label, value, trend }: { label: string; value: string; trend?: Trend | null }) {
  return (
    <div className="flex h-8 items-center gap-2 text-sm">
      <dt className="min-w-0 flex-1 truncate">{label}</dt>
      <dd>{value}</dd>
      {trend && <TrendMark trend={trend} />}
    </div>
  );
}

const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
export const compact = (n: number) => short.format(n);

export function Counts({ counts: [views, comments, likes], size = 18, className = "gap-6 text-sm" }: { counts: [number, number, number]; size?: number; className?: string }) {
  return (
    <span className={`flex text-muted ${className}`}>
      {([["stats", views, "views"], ["comment", comments, "comments"], ["liked", likes, "likes"]] as const).map(([icon, n, label]) => (
        <span key={label} aria-label={`${n} ${label}`} className="flex items-center gap-1.5">
          <Icon name={icon} size={size} />
          {compact(n)}
        </span>
      ))}
    </span>
  );
}
