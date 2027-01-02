import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import LibraryGrid from "@/components/playlist/LibraryGrid";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { libraryPlaylists } from "@/lib/playlists";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Playlists" };

async function Playlists() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="playlists" title="Enjoy your favorite videos" text="Sign in to access videos that you've liked or saved" next="/feed/playlists" />;
  const now = await requestTime();
  const { liked, watchLater, owned, saved } = await libraryPlaylists(me);
  const entries = [liked, watchLater, ...owned].map((card) => ({ card, saved: false })).concat(saved.map((card) => ({ card, saved: true })));
  return (
    <div className="mx-auto max-w-[1284px] px-6">
      <h1 className="pt-6 pb-4 text-4xl leading-[50px] font-bold">Playlists</h1>
      <LibraryGrid entries={entries} now={now} />
    </div>
  );
}

export default function PlaylistsPage() {
  return (
    <PageSuspense>
      <Playlists />
    </PageSuspense>
  );
}
