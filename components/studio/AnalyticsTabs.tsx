import Link from "next/link";

const TABS = [
  ["overview", "Overview"],
  ["content", "Content"],
  ["audience", "Audience"],
] as const;

export default function AnalyticsTabs({ active, revenue = false }: { active: string; revenue?: boolean }) {
  return (
    <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
      {[...TABS, ...(revenue ? ([["revenue", "Revenue"]] as const) : [])].map(([key, label]) => (
        <Link key={key} href={key === "overview" ? "/studio/analytics" : `/studio/analytics?tab=${key}`} className={`flex h-12 shrink-0 items-center border-b-[3px] px-6 text-[15px] ${active === key ? "border-[#cc0000] font-medium" : "border-transparent text-muted hover:text-text"}`}>
          {label}
        </Link>
      ))}
      <span className="flex h-12 items-center border-b-[3px] border-transparent px-6 text-[15px] text-muted/60">Research</span>
    </div>
  );
}
