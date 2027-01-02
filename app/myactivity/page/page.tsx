import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ActivityList from "@/components/history/ActivityList";
import { ActivityHeading, Spinner } from "@/components/history/activity";
import PageSuspense from "@/components/PageSuspense";
import { ACTIVITY } from "@/lib/brand";
import { chatActivity, commentActivity, postActivity } from "@/lib/history";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

const PAGES = {
  youtube_comments: { kind: "comments", title: "Your YouTube comments", text: "Comments you've posted on YouTube videos and posts. Deleting a comment here also removes it from YouTube." },
  youtube_live_chat: { kind: "chat", title: "Your YouTube live chat messages", text: "Messages you've sent in YouTube live chats. Deleting a message here also removes it from the chat." },
  youtube_posts_activity: { kind: "posts", title: "Your YouTube posts activity", text: "Your likes, dislikes and poll votes on YouTube posts." },
} as const;

type Key = keyof typeof PAGES;

const pageFor = (value: unknown) => (typeof value === "string" && Object.hasOwn(PAGES, value) ? (value as Key) : null);

export async function generateMetadata({ searchParams }: PageProps<"/myactivity/page">): Promise<Metadata> {
  const key = pageFor((await searchParams).page);
  return { title: key ? PAGES[key].title : ACTIVITY };
}

async function Activity({ searchParams }: { searchParams: PageProps<"/myactivity/page">["searchParams"] }) {
  const [params, me] = await Promise.all([searchParams, viewer()]);
  const key = pageFor(params.page);
  if (!key) notFound();
  if (!me) redirect(`/signin?next=${encodeURIComponent(`/myactivity/page?page=${key}`)}`);
  const page = PAGES[key];
  const now = await requestTime();
  const channel = me.channel?.id;
  const data =
    page.kind === "posts"
      ? await postActivity(me.id, { now })
      : !channel
        ? { items: [], next: null }
        : page.kind === "comments"
          ? await commentActivity(channel, { now })
          : await chatActivity(channel, { now });
  return (
    <>
      <ActivityHeading title={page.title} text={page.text} />
      <ActivityList key={`${key}:${now}`} kind={page.kind} initial={data.items} next={data.next} />
    </>
  );
}

export default function Page({ searchParams }: PageProps<"/myactivity/page">) {
  return (
    <div className="mx-auto max-w-[720px]">
      <PageSuspense fallback={<Spinner />}>
        <Activity searchParams={searchParams} />
      </PageSuspense>
    </div>
  );
}
