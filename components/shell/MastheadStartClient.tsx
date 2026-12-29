import Link from "next/link";
import Logo, { PremiumLogo } from "@/components/Logo";
import CountryCode from "./CountryCode";
import { GuideButton } from "./ShellProvider";

export function MastheadStartClient({ premium = false }: { premium?: boolean }) {
  return (
    <div className="flex shrink-0 items-center">
      <GuideButton />
      <Link
        href="/"
        aria-label={premium ? "YouTube Premium Home" : "YouTube Home"}
        title={premium ? "YouTube Premium Home" : "YouTube Home"}
        className="relative flex h-14 items-center pt-[18px] pb-[18px] pl-1 min-[420px]:pr-2 min-[500px]:pr-[14px] min-[500px]:pl-4"
      >
        {premium ? <PremiumLogo /> : <Logo />}
        <CountryCode />
      </Link>
    </div>
  );
}
