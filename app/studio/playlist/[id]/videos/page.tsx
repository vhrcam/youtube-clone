import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import NoAccess from "@/components/studio/NoAccess";
import PlaylistVideos from "@/components/studio/playlists/PlaylistVideos";
import { access } from "@/lib/access";
import { playlistVideos, studioPlaylist } from "@/lib/studioPlaylists";

export const metadata: Metadata = { title: "Playlist videos" };

async function Videos({ params }: { params: PageProps<"/studio/playlist/[id]/videos">["params"] }) {
  const [{ id }, me] = await Promise.all([params, access("view")]);
  if (!me) return <NoAccess />;
  const playlist = await studioPlaylist(id);
  if (!playlist) return <p className="px-8 pt-10 text-base">This playlist isn&apos;t available.</p>;
  const videos = await playlistVideos(id, me.channel.id);
  return <PlaylistVideos key={videos.map((v) => v.id).join()} playlist={playlist} videos={videos} />;
}

export default function PlaylistVideosPage({ params }: PageProps<"/studio/playlist/[id]/videos">) {
  return (
    <PageSuspense>
      <Videos params={params} />
    </PageSuspense>
  );
}
