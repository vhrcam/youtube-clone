import type { Metadata } from "next";
import { Suspense } from "react";
import SortMenu from "@/components/channel/SortMenu";
import Unavailable from "@/components/Unavailable";
import PlaylistCard from "@/components/video/PlaylistCard";
import { channelPlaylists } from "@/lib/playlists";
import { viewer } from "@/lib/session";
import { channelFromParam } from "../data";

const SORTS = { added: "Date added (newest)", updated: "Last video added" };

export async function generateMetadata({ params }: PageProps<"/[handle]/playlists">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Playlists({ params, searchParams }: PageProps<"/[handle]/playlists">) {
  const [{ handle }, { sort }, me] = await Promise.all([params, searchParams, viewer()]);
  const channel = await channelFromParam(handle);
  if (!channel) return <Unavailable />;
  const order = sort === "updated" ? "updated" : "added";
  const playlists = await channelPlaylists(channel.id, me?.id ?? null, { sort: order });
  if (!playlists.length) return <p className="py-20 text-center text-base text-muted">This channel has no playlists.</p>;
  return (
    <div className="pt-6">
      <div className="mb-6 flex items-center gap-4">
        <h2 className="text-base font-medium">Created playlists</h2>
        <SortMenu options={SORTS} active={order} />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-x-4 gap-y-8">
        {playlists.map((p) => (
          <PlaylistCard key={p.id} playlist={p} />
        ))}
      </div>
    </div>
  );
}

export default function ChannelPlaylists(props: PageProps<"/[handle]/playlists">) {
  return (
    <Suspense>
      <Playlists {...props} />
    </Suspense>
  );
}
