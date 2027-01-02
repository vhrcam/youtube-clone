import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { Chip, inline, soft } from "@/components/google/cards";
import { Symbol } from "@/components/google/icons";
import SearchAccount from "@/components/google/SearchAccount";
import PageSuspense from "@/components/PageSuspense";
import { accountOwner } from "@/lib/google";

export const metadata: Metadata = { title: { absolute: "Google Account" } };

async function Home() {
  const me = await accountOwner("/myaccount");
  return (
    <>
      <div className="mt-[66px] flex flex-col items-center text-center">
        <div className="relative">
          <Avatar src={me.channel?.avatar ?? null} name={me.name} size={96} />
          <Link href={me.channel ? "/studio/customization" : "/myaccount/personal-info"} aria-label="Change profile picture" className="absolute -right-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full bg-[#f0f4f9] dark:bg-[#131314]">
            <Symbol name="camera" className="size-5" />
          </Link>
        </div>
        <h1 className="mt-[18px] max-w-full text-[32px] leading-10 [overflow-wrap:anywhere]">{me.name}</h1>
        <p className={`mt-[5px] text-base leading-6 [overflow-wrap:anywhere] ${soft}`}>{me.email}</p>
      </div>
      <div className="mt-[35px]">
        <SearchAccount large />
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Chip href="/myaccount/password">My password</Chip>
        <Chip href="/myaccount/device-activity">Devices</Chip>
        <Chip href="https://passwords.google.com/">Password Manager</Chip>
        <Chip href="/myactivity/product/youtube">My Activity</Chip>
        <Chip href="/myaccount/personal-info">Email</Chip>
      </div>
      <p className={`mt-auto pt-16 text-sm leading-5 ${soft}`}>
        Only you can see your settings. You might also want to review your settings for Maps, Search, or whichever Google services you use most. Google keeps your data private, safe, and secure.{" "}
        <a href="https://safety.google/" target="_blank" rel="noreferrer" className={inline}>
          Learn more
        </a>
      </p>
    </>
  );
}

export default function AccountHome() {
  return (
    <PageSuspense>
      <Home />
    </PageSuspense>
  );
}
