import Link from "next/link";
import { tab, tabs } from "./styles";

export type EarnTab = "overview" | "memberships" | "supers";

export default function EarnTabs({ active }: { active: EarnTab }) {
  const link = (key: EarnTab, label: string, href: string) => (
    <Link href={href} className={tab(active === key)}>
      {label}
    </Link>
  );
  return (
    <div className={`${tabs} mt-4`}>
      {link("overview", "Overview", "/studio/earn")}
      {link("memberships", "Memberships", "/studio/earn?tab=memberships")}
      {link("supers", "Supers", "/studio/earn?tab=supers")}
    </div>
  );
}
