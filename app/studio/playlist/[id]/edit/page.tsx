import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import { ReadOnly } from "@/components/studio/Access";
import NoAccess from "@/components/studio/NoAccess";
import EditPlaylist from "@/components/studio/playlists/EditPlaylist";
import { access } from "@/lib/access";
import { studioPlaylist } from "@/lib/studioPlaylists";

export const metadata: Metadata = { title: "Playlist details" };

async function Details({ params }: { params: PageProps<"/studio/playlist/[id]/edit">["params"] }) {
  const [{ id }, me] = await Promise.all([params, access("view")]);
  if (!me) return <NoAccess />;
  const playlist = await studioPlaylist(id);
  if (!playlist) return <p className="px-8 pt-10 text-base">This playlist isn&apos;t available.</p>;
  return (
    <ReadOnly>
      <EditPlaylist key={playlist.updatedAt} playlist={playlist} />
    </ReadOnly>
  );
}

export default function PlaylistDetails({ params }: PageProps<"/studio/playlist/[id]/edit">) {
  return (
    <PageSuspense>
      <Details params={params} />
    </PageSuspense>
  );
}
