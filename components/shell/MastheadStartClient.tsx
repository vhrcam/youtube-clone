import Link from "next/link";
import Logo from "@/components/Logo";
import CountryCode from "./CountryCode";
import { GuideButton } from "./ShellProvider";

export function MastheadStartClient() {
  return (
    <div className="flex shrink-0 items-center">
      <GuideButton />
      <Link href="/" aria-label="YouTube Home" title="YouTube Home" className="relative flex h-14 items-center pt-[18px] pr-[14px] pb-[18px] pl-4">
        <Logo />
        <CountryCode />
      </Link>
    </div>
  );
}
