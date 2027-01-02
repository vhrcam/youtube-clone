import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import PageSuspense from "@/components/PageSuspense";
import { BRAND } from "@/lib/brand";
import { destination } from "@/lib/leave";

export const metadata: Metadata = { title: { absolute: BRAND } };

const pill = "h-9 rounded-full px-4 text-sm leading-9 font-medium";

async function Warning({ searchParams }: Pick<PageProps<"/redirect">, "searchParams">) {
  const url = destination((await searchParams).q);
  if (!url) notFound();
  return (
    <main className="mx-auto mt-[106px] max-w-[976px] px-4 text-center font-[Arial,sans-serif]">
      <h1 className="text-2xl leading-7 font-bold">Are you sure you want to leave YouTube?</h1>
      <p className="mt-10 text-base break-words text-muted">
        This link is taking you to a site outside of YouTube (<b className="text-text">{url.host}</b>).
      </p>
      <div className="mt-12 flex justify-center gap-6">
        <a href={url.href} rel="nofollow" className={`${pill} text-blue`}>
          Go To Site
        </a>
        <Link href="/" className={`${pill} bg-text text-bg`}>
          Back to YouTube
        </Link>
      </div>
    </main>
  );
}

export default function LeavePage({ searchParams }: PageProps<"/redirect">) {
  return (
    <>
      <header className="px-8 pt-[18px]">
        <Link href="/" aria-label={`${BRAND} Home`} className="block w-fit">
          <Logo />
        </Link>
      </header>
      <PageSuspense>
        <Warning searchParams={searchParams} />
      </PageSuspense>
    </>
  );
}
