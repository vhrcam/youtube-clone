import Link from "next/link";

export type EarnTab = "overview" | "memberships" | "supers";

export default function EarnTabs({ active }: { active: EarnTab }) {
  const tab = (key: EarnTab, label: string, href: string) => (
    <Link href={href} className={`flex h-12 shrink-0 items-center px-6 text-[15px] ${active === key ? "border-b-[3px] border-[#cc0000] font-medium" : "text-muted hover:text-text"}`}>
      {label}
    </Link>
  );
  return (
    <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
      {tab("overview", "Overview", "/studio/earn")}
      {tab("memberships", "Memberships", "/studio/earn?tab=memberships")}
      {tab("supers", "Supers", "/studio/earn?tab=supers")}
    </div>
  );
}
