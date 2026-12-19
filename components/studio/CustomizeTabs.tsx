import Link from "next/link";

export default function CustomizeTabs({ active }: { active: "profile" | "home" }) {
  const tab = (key: "profile" | "home", label: string, href: string) => (
    <Link href={href} className={`flex h-12 shrink-0 items-center px-6 text-[15px] ${active === key ? "border-b-[3px] border-[#cc0000] font-medium" : "text-muted hover:text-text"}`}>
      {label}
    </Link>
  );
  return (
    <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
      {tab("profile", "Profile", "/studio/customization")}
      {tab("home", "Home tab", "/studio/customization?tab=home")}
    </div>
  );
}
