import type { Metadata } from "next";
import SortMenu from "@/components/channel/SortMenu";
import NoSubscriptions from "@/components/NoSubscriptions";
import PageSuspense from "@/components/PageSuspense";
import ChannelResult from "@/components/search/ChannelResult";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";
import { subscribedChannels } from "@/lib/subscriptions";

export const metadata: Metadata = { title: "Subscriptions" };

const SORTS = { relevant: "Most relevant", activity: "New activity", az: "A-Z" } as const;

async function Channels({ searchParams }: { searchParams: PageProps<"/feed/channels">["searchParams"] }) {
  const [me, params] = await Promise.all([viewer(), searchParams]);
  if (!me) return <SignedOutPrompt icon="subscriptions" title="Don't miss new videos" text="Sign in to see updates from your favorite YouTube channels" next="/feed/channels" />;
  const sort = (typeof params.sort === "string" && params.sort in SORTS ? params.sort : "relevant") as keyof typeof SORTS;
  const channels = await subscribedChannels(me.id, sort);
  if (!channels.length) return <NoSubscriptions />;
  return (
    <div className="mx-auto max-w-[1096px] px-6 pb-10">
      <h1 className="pt-6 pb-4 text-4xl leading-[50px] font-bold">All subscriptions</h1>
      <SortMenu options={SORTS} active={sort} />
      <div className="mt-4 space-y-4">
        {channels.map((c) => (
          <ChannelResult key={c.id} channel={c} notify={c.notify} signedIn own={false} />
        ))}
      </div>
    </div>
  );
}

export default function ManageSubscriptions({ searchParams }: PageProps<"/feed/channels">) {
  return (
    <PageSuspense>
      <Channels searchParams={searchParams} />
    </PageSuspense>
  );
}
