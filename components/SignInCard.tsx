"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export default function SignInCard({ title, text, className = "" }: { title: string; text: string; className?: string }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const next = encodeURIComponent(pathname + (query ? `?${query}` : ""));
  return (
    <div role="dialog" className={`z-[2100] w-[400px] max-w-[calc(100vw-24px)] rounded-xl bg-menu px-6 pt-6 pb-4 text-left shadow-[0_4px_32px_0_rgba(0,0,0,0.1)] ${className}`}>
      <p className="text-base leading-[22px]">{title}</p>
      <p className="mt-4 text-sm leading-5 text-muted">{text}</p>
      <div className="mt-6">
        <Link href={`/signin?next=${next}`} className="-ml-4 inline-flex h-9 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
          Sign in
        </Link>
      </div>
    </div>
  );
}
