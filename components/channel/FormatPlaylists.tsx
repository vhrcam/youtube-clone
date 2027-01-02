import Unavailable from "@/components/Unavailable";
import PlaylistCard from "@/components/video/PlaylistCard";
import { formatPlaylists } from "@/lib/explore";
import { requestTime } from "@/lib/time";
import { channelFromParam } from "@/app/(main)/[handle]/data";

export default async function FormatPlaylists({ handle, format }: { handle: string; format: "podcast" | "course" }) {
  const channel = await channelFromParam(handle);
  if (!channel) return <Unavailable />;
  const playlists = await formatPlaylists(format, { sort: "recent", now: await requestTime(), channelId: channel.id });
  if (!playlists.length) return <p className="py-20 text-center text-base text-muted">This channel has no {format === "podcast" ? "podcasts" : "courses"}.</p>;
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-x-4 gap-y-8 pt-6">
      {playlists.map((p) => (
        <PlaylistCard key={p.id} playlist={p} unit={format === "podcast" ? "episode" : "lesson"} square={format === "podcast"} />
      ))}
    </div>
  );
}
