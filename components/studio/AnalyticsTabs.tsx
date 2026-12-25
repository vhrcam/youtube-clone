import Link from "next/link";

export default function AnalyticsTabs({ base, tabs, active, keep = {} }: { base: string; tabs: readonly (readonly [key: string, label: string])[]; active: string; keep?: Record<string, string> }) {
  return (
    <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
      {tabs.map(([key, label], i) => (
        <Link key={key} href={`${base}?${new URLSearchParams({ ...(i && { tab: key }), ...keep })}`.replace(/\?$/, "")} className={`flex h-12 shrink-0 items-center border-b-[3px] px-6 text-[15px] ${active === key ? "border-[#cc0000] font-medium" : "border-transparent text-muted hover:text-text"}`}>
          {label}
        </Link>
      ))}
    </div>
  );
}
