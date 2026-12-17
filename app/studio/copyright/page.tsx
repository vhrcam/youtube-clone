import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CopyrightTable from "@/components/studio/CopyrightTable";
import NoChannel from "@/components/studio/NoChannel";
import { channelMatches, newMatchCount } from "@/lib/copyright";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Channel copyright" };

const TABS = [
  ["requests", "Removal requests"],
  ["matches", "Matches"],
  ["archive", "Archive"],
] as const;

async function Copyright({ searchParams }: { searchParams: PageProps<"/studio/copyright">["searchParams"] }) {
  const [me, params] = await Promise.all([viewer(), searchParams]);
  if (!me?.channel) return <NoChannel />;
  const tab = TABS.find(([key]) => key === params.tab)?.[0] ?? "requests";
  const [rows, fresh] = await Promise.all([channelMatches(me.channel.id, tab), newMatchCount(me.channel.id)]);
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[25px] font-medium">Channel copyright</h1>
      <div className="no-scrollbar mt-4 flex overflow-x-auto border-b border-studio-border">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={key === "requests" ? "/studio/copyright" : `/studio/copyright?tab=${key}`}
            className={`flex h-12 shrink-0 items-center gap-2 px-6 text-[15px] ${tab === key ? "border-b-[3px] border-[#cc0000] font-medium" : "text-muted hover:text-current"}`}
          >
            {label}
            {key === "matches" && fresh > 0 && <span className="rounded-full bg-[#cc0000] px-1.5 text-xs leading-[18px] font-medium text-white">{fresh}</span>}
          </Link>
        ))}
      </div>
      <div className="overflow-x-auto">
        <CopyrightTable list={tab} rows={rows} />
      </div>
    </div>
  );
}

export default function StudioCopyright(props: PageProps<"/studio/copyright">) {
  return (
    <Suspense>
      <Copyright searchParams={props.searchParams} />
    </Suspense>
  );
}
