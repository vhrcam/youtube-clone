import Link from "next/link";
import { tab } from "./styles";

export default function AnalyticsTabs({ base, tabs, active, keep = {}, children }: { base: string; tabs: readonly (readonly [key: string, label: string])[]; active: string; keep?: Record<string, string>; children?: React.ReactNode }) {
  return (
    <div className="-mx-8 mt-4 flex flex-wrap-reverse items-end justify-between gap-x-6 border-b border-studio-border px-8">
      <nav className="no-scrollbar flex min-w-0 gap-10 overflow-x-auto">
        {tabs.map(([key, label], i) => (
          <Link key={key} href={`${base}?${new URLSearchParams({ ...(i && { tab: key }), ...keep })}`.replace(/\?$/, "")} className={tab(active === key)}>
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
