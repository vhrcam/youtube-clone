import Link from "next/link";
import { tab, tabs as row } from "./styles";

export default function AnalyticsTabs({ base, tabs, active, keep = {} }: { base: string; tabs: readonly (readonly [key: string, label: string])[]; active: string; keep?: Record<string, string> }) {
  return (
    <div className={`${row} mt-4`}>
      {tabs.map(([key, label], i) => (
        <Link key={key} href={`${base}?${new URLSearchParams({ ...(i && { tab: key }), ...keep })}`.replace(/\?$/, "")} className={tab(active === key)}>
          {label}
        </Link>
      ))}
    </div>
  );
}
