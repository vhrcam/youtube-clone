import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CopyrightTable from "@/components/studio/CopyrightTable";
import NoAccess from "@/components/studio/NoAccess";
import { tab as tabStyle, tabs } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { channelMatches, newMatchCount } from "@/lib/copyright";

export const metadata: Metadata = { title: "Channel copyright" };

const TABS = [
  ["requests", "Removal requests"],
  ["matches", "Matches"],
  ["archive", "Archive"],
] as const;

async function Copyright({ searchParams }: { searchParams: PageProps<"/studio/copyright">["searchParams"] }) {
  const [me, params] = await Promise.all([access("view"), searchParams]);
  if (!me) return <NoAccess />;
  const tab = TABS.find(([key]) => key === params.tab)?.[0] ?? "requests";
  const [rows, fresh] = await Promise.all([channelMatches(me.channel.id, tab), newMatchCount(me.channel.id)]);
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Channel copyright</h1>
      <div className={`${tabs} mt-4`}>
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={key === "requests" ? "/studio/copyright" : `/studio/copyright?tab=${key}`}
            className={tabStyle(tab === key)}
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
