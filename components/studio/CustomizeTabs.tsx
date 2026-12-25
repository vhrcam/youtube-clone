import Link from "next/link";
import { tab, tabs } from "./styles";

export default function CustomizeTabs({ active }: { active: "profile" | "home" }) {
  const link = (key: "profile" | "home", label: string, href: string) => (
    <Link href={href} className={tab(active === key)}>
      {label}
    </Link>
  );
  return (
    <div className={`${tabs} mt-4`}>
      {link("profile", "Profile", "/studio/customization")}
      {link("home", "Home tab", "/studio/customization?tab=home")}
    </div>
  );
}
