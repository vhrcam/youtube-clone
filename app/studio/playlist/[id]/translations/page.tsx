import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import NoAccess from "@/components/studio/NoAccess";
import PlaylistLanguages from "@/components/studio/playlists/PlaylistLanguages";
import { access } from "@/lib/access";
import { studioPlaylist } from "@/lib/studioPlaylists";
import { playlistTexts } from "@/lib/translations";

export const metadata: Metadata = { title: "Playlist languages" };

async function Languages({ params }: { params: PageProps<"/studio/playlist/[id]/translations">["params"] }) {
  const [{ id }, me] = await Promise.all([params, access("view")]);
  if (!me) return <NoAccess />;
  const [playlist, texts] = await Promise.all([studioPlaylist(id), playlistTexts(id)]);
  if (!playlist) return <p className="px-8 pt-10 text-base">This playlist isn&apos;t available.</p>;
  return <PlaylistLanguages playlist={playlist} texts={texts} />;
}

export default function PlaylistLanguagesPage({ params }: PageProps<"/studio/playlist/[id]/translations">) {
  return (
    <PageSuspense>
      <Languages params={params} />
    </PageSuspense>
  );
}
