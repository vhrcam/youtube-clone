import Chips from "@/components/home/Chips";
import PageSuspense from "@/components/PageSuspense";
import PostComposer from "@/components/posts/PostComposer";
import PostList from "@/components/posts/PostList";
import Unavailable from "@/components/Unavailable";
import { moreChannelPosts } from "@/lib/actions/posts";
import { membershipsOpen } from "@/lib/memberships";
import { channelPosts } from "@/lib/posts";
import { can } from "@/lib/roles";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";
import { channelFromParam } from "../../data";

async function Posts({ params, searchParams }: PageProps<"/[handle]/posts">) {
  const [{ handle }, { view }, me, now] = await Promise.all([params, searchParams, viewer(), requestTime()]);
  const channel = await channelFromParam(handle);
  if (!channel) return <Unavailable />;
  const own = me?.channel?.id === channel.id;
  const kind = own && view === "Scheduled" ? "scheduled" : "published";
  const first = await channelPosts(channel.id, me?.id ?? null, { view: kind });
  return (
    <div className="max-w-[642px] space-y-6 pt-6">
      {own && (
        <>
          <PostComposer channel={me.channel!} members={await membershipsOpen(channel.id)} />
          <Chips chips={["Published", "Scheduled"]} active={kind === "scheduled" ? "Scheduled" : "Published"} param="view" />
        </>
      )}
      {first.items.length ? (
        <PostList
          key={`${kind} ${first.items[0].id}`}
          first={first}
          more={moreChannelPosts.bind(null, channel.id, kind)}
          now={now}
          me={{ signedIn: Boolean(me), channelId: me?.channel?.id ?? null, canDelete: can(me?.role, "manage") }}
        />
      ) : (
        <p className="py-16 text-center text-base text-muted">{kind === "scheduled" ? "Posts you schedule appear here until they're published." : own ? "Posts appear here after you publish them." : "This channel hasn't posted yet"}</p>
      )}
    </div>
  );
}

export default function ChannelPosts(props: PageProps<"/[handle]/posts">) {
  return (
    <PageSuspense>
      <Posts {...props} />
    </PageSuspense>
  );
}
