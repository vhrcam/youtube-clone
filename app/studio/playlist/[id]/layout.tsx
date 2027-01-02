import PageSuspense from "@/components/PageSuspense";
import PlaylistNav from "@/components/studio/playlists/PlaylistNav";
import { studioPlaylist } from "@/lib/studioPlaylists";

async function Nav({ params }: { params: Promise<{ id: string }> }) {
  const playlist = await studioPlaylist((await params).id);
  return playlist && <PlaylistNav playlist={playlist} />;
}

export default function StudioPlaylistLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  return (
    <>
      <PageSuspense>
        <Nav params={params} />
      </PageSuspense>
      {children}
    </>
  );
}
