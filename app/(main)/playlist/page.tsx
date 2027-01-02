import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import PlaylistView from "@/components/playlist/PlaylistView";
import { BRAND } from "@/lib/brand";
import { chartList, isChart } from "@/lib/charts";
import { channelEmoji, membership } from "@/lib/memberships";
import { isMix } from "@/lib/mixes";
import { chartPlaylist, finishedLessons, getPlaylist, type PlaylistDetail, playlistEntries } from "@/lib/playlists";
import { type Viewer, viewer } from "@/lib/session";
import { shareTags } from "@/lib/share";
import { requestTime } from "@/lib/time";

export async function generateMetadata({ searchParams }: PageProps<"/playlist">): Promise<Metadata> {
  const { list } = await searchParams;
  const viewerId = (await viewer())?.id ?? null;
  if (typeof list === "string" && isChart(list)) await requestTime();
  const playlist = typeof list !== "string" ? null : isChart(list) ? await chartList(list, viewerId) : await getPlaylist(list, viewerId);
  if (!playlist) return { title: { absolute: BRAND } };
  const [description, image] = "videos" in playlist ? ["", playlist.videos[0]?.thumbnail] : [playlist.description, playlist.image ?? playlist.thumbnail];
  if ("dbId" in playlist && playlist.visibility === "private") return { title: playlist.title };
  return {
    title: playlist.title,
    ...(await shareTags({ title: playlist.title, description, path: `/playlist?list=${playlist.id}`, image: image ? { url: image } : null, og: { type: "website" } })),
  };
}

function Skeleton() {
  return (
    <div className="min-[1096px]:flex min-[1096px]:gap-9 min-[1096px]:pt-6 min-[1096px]:pr-8 min-[1096px]:pl-6">
      <div className="h-[222px] bg-skeleton min-[1096px]:h-[calc(100vh-104px)] min-[1096px]:w-[360px] min-[1096px]:shrink-0 min-[1096px]:rounded-2xl" />
      <div className="flex-1 space-y-4 max-[1096px]:px-8 max-[1096px]:pt-2 max-[600px]:px-4">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex gap-3">
            <div className="aspect-video w-[200px] rounded-lg bg-skeleton" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded bg-skeleton" />
              <div className="h-3 w-1/3 rounded bg-skeleton" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function commentsOn({ dbId, comments }: PlaylistDetail, me: Viewer | null) {
  if (!comments) return;
  const { owner } = comments;
  const [list, member] = await Promise.all([channelEmoji(owner.id), me?.channel?.id === owner.id || membership(me?.id, owner.id).then(Boolean)]);
  return {
    kind: "course" as const,
    id: dbId,
    ...comments,
    me: { signedIn: Boolean(me), name: me?.name ?? null, channel: me?.channel ?? null },
    emoji: { channelId: owner.id, channel: { name: owner.name, avatar: owner.avatar }, list, member },
  };
}

async function Playlist({ searchParams }: { searchParams: PageProps<"/playlist">["searchParams"] }) {
  const [{ list, jct }, me] = await Promise.all([searchParams, viewer()]);
  if (typeof list === "string" && isMix(list))
    return (
      <div className="p-4 min-[1000px]:pl-[216px]">
        <div role="alert" className="bg-[#b91f1f] p-3 text-[13px] font-bold text-white">
          This playlist type is unviewable.
        </div>
      </div>
    );
  if (typeof list === "string" && isChart(list)) {
    const now = await requestTime();
    const chart = await chartPlaylist(list, me?.id ?? null);
    if (chart) return <PlaylistView key={`${list}:${now}`} playlist={chart.detail} entries={chart.entries} now={now} signedIn={Boolean(me)} />;
  }
  const playlist = typeof list === "string" && !isChart(list) ? await getPlaylist(list, me?.id ?? null, { ownerId: me?.ownerId, jct: typeof jct === "string" ? jct : null }) : null;
  if (!playlist) {
    return (
      <div className="px-6 pt-4">
        <div role="alert" className="bg-[#b91f1f] p-3 text-[13px] font-bold text-white">
          The playlist does not exist.
        </div>
      </div>
    );
  }
  const [entries, now, finished, comments] = await Promise.all([
    playlistEntries(playlist, me?.id ?? null),
    requestTime(),
    playlist.format === "course" ? finishedLessons(playlist.dbId, me?.id ?? null) : undefined,
    commentsOn(playlist, me),
  ]);
  return <PlaylistView key={`${playlist.id}:${now}`} playlist={playlist} entries={entries} finished={finished} comments={comments} now={now} signedIn={Boolean(me)} />;
}

export default function PlaylistPage({ searchParams }: PageProps<"/playlist">) {
  return (
    <PageSuspense fallback={<Skeleton />}>
      <Playlist searchParams={searchParams} />
    </PageSuspense>
  );
}
