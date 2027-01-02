import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import { Only } from "@/components/studio/Access";
import Issues from "@/components/studio/copyright/Issues";
import Matches from "@/components/studio/copyright/Matches";
import Messages from "@/components/studio/copyright/Messages";
import Requests from "@/components/studio/copyright/Requests";
import { LearnMore } from "@/components/studio/Hint";
import NoAccess from "@/components/studio/NoAccess";
import { chip, primary, tab as tabStyle, tabs } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { claimIssues, hasReferences } from "@/lib/claims";
import { channelMatches, hasMatchTool, removalRequests, sentMessages } from "@/lib/copyright";

export const metadata: Metadata = { title: "Content detection" };

const LISTS = {
  matches: ["Matches", "Videos on other channels that match yours. A match isn't always a copyright problem, so review each one before you act."],
  issues: ["Claim issues", "Disputes and appeals of copyright claims on videos that use your content. Disputed claims expire after 30 days and appealed claims after 7 days."],
  requests: ["Removal requests", "Videos you asked YouTube to remove because they use your copyrighted work."],
  messages: ["Messages", "Messages you sent to channels about matching videos."],
  archive: ["Archive", "Matches you decided not to act on. The videos themselves aren't affected."],
} as const;

function Likeness() {
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <Icon name="account" size={96} className="text-muted" />
      <h2 className="mt-6 text-2xl font-bold">Find videos that use your likeness</h2>
      <p className="mt-2 max-w-[520px] text-sm text-muted">
        Likeness detection looks for videos where your face may have been altered or made with AI, so you can review them and ask for their removal. <LearnMore article="likeness" />
      </p>
      <p className="mt-6 text-sm">Likeness detection isn&apos;t available in your country or region yet.</p>
    </div>
  );
}

async function Copyright({ channel, params }: { channel: { id: string; name: string }; params: Record<string, string | string[] | undefined> }) {
  const { id, name } = channel;
  const [tool, references] = await Promise.all([hasMatchTool(id), hasReferences(id)]);
  const keys = (Object.keys(LISTS) as (keyof typeof LISTS)[]).filter((key) => key === "requests" || (key === "issues" ? references : tool));
  const list = keys.find((key) => key === params.list) ?? keys[0];
  const requestId = typeof params.request === "string" ? params.request : undefined;
  return (
    <>
      <div className="flex min-h-[84px] items-center justify-between gap-x-6 gap-y-4 py-6 max-sm:flex-wrap">
        <p className="max-w-[640px] text-sm text-muted">
          {LISTS[list][1]} <LearnMore article={list === "requests" ? "removal" : list === "issues" ? "claims" : "matches"} />
        </p>
        <Only>
          <Link href="/studio/copyright/new" className={primary}>
            New removal request
          </Link>
        </Only>
      </div>
      {keys.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {keys.map((key) => (
            <Link key={key} href={`/studio/copyright?list=${key}`} className={chip(key === list)}>
              {LISTS[key][0]}
            </Link>
          ))}
        </div>
      )}
      {list === "requests" ? (
        <Requests rows={await removalRequests(id)} />
      ) : list === "issues" ? (
        <Issues rows={await claimIssues(id)} />
      ) : list === "messages" ? (
        <Messages rows={await sentMessages(id)} />
      ) : (
        <Matches key={list} archived={list === "archive"} channel={name} rows={await channelMatches(id, list === "archive" ? "archived" : "new", { requestId: list === "matches" ? requestId : undefined })} />
      )}
    </>
  );
}

async function Detection({ searchParams }: { searchParams: PageProps<"/studio/copyright">["searchParams"] }) {
  const [me, params] = await Promise.all([access("view"), searchParams]);
  if (!me) return <NoAccess />;
  const likeness = params.tab === "likeness";
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Content detection</h1>
      <div className={`${tabs} mt-4`}>
        <Link href="/studio/copyright" className={tabStyle(!likeness)}>
          Copyright
        </Link>
        <Link href="/studio/copyright?tab=likeness" className={tabStyle(likeness)}>
          Likeness
          <span className="rounded border border-current px-1 text-xs leading-[18px]">Beta</span>
        </Link>
      </div>
      {likeness ? <Likeness /> : <Copyright channel={me.channel} params={params} />}
    </div>
  );
}

export default function ContentDetection(props: PageProps<"/studio/copyright">) {
  return (
    <PageSuspense>
      <Detection searchParams={props.searchParams} />
    </PageSuspense>
  );
}
