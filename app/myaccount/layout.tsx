import type { Metadata } from "next";
import { Google_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import Avatar from "@/components/Avatar";
import Shell from "@/components/google/Shell";
import { Toaster } from "@/components/Toast";
import { loginViewer as viewer } from "@/lib/session";

const sans = Google_Sans({ subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = { title: { default: "Google Account", template: "%s" } };

async function Account() {
  const me = await viewer();
  if (!me) return null;
  return (
    <Link href="/myaccount" title={`Google Account: ${me.name}\n(${me.email})`} className="grid size-12 place-items-center rounded-full hover:bg-[#444746]/[.08] dark:hover:bg-[#c4c7c5]/[.08]">
      <Avatar src={me.channel?.avatar ?? null} name={me.name} size={32} />
    </Link>
  );
}

export default function AccountLayout({ children }: LayoutProps<"/myaccount">) {
  return (
    <div className={sans.className}>
      <Suspense>
        <Shell
          account={
            <Suspense fallback={<div className="size-12" />}>
              <Account />
            </Suspense>
          }
        >
          {children}
        </Shell>
      </Suspense>
      <Toaster />
    </div>
  );
}
