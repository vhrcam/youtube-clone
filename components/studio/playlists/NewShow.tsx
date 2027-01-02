"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { plainPlaylists } from "@/lib/actions/studioPlaylists";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import StudioDialog from "../StudioDialog";
import { useGate } from "../useGate";
import FeedDialog from "./FeedDialog";
import PlaylistDialog from "./PlaylistDialog";
import { PlaylistTask } from "./PlaylistOptions";

const WAYS = {
  podcast: [
    ["new", "podcasts", "Create a new podcast", "Start with an empty podcast, then add your episodes"],
    ["set", "playlists", "Set an existing playlist as a podcast", "Choose a playlist that already has your episodes"],
    ["feed", "rss", "Submit RSS feed", "Turn the episodes in your RSS feed into videos"],
  ],
  course: [
    ["new", "courses", "Create a new course", "Start with an empty course, then add your videos"],
    ["set", "playlists", "Set an existing playlist as a course", "Choose a playlist with at least 3 of your videos"],
  ],
} satisfies Record<string, [string, IconName, string, string][]>;

export default function NewShow({ format, onClose }: { format: "podcast" | "course"; onClose: () => void }) {
  const router = useRouter();
  const canFeed = useGate("rss");
  const [way, setWay] = useState<string | null>(null);
  const [playlists, setPlaylists] = useState<StudioPlaylist[] | null>(null);
  const [playlist, setPlaylist] = useState<StudioPlaylist | null>(null);
  const choose = (key: string) => {
    if (key === "feed" && !canFeed()) return onClose();
    setWay(key);
    if (key === "set") plainPlaylists().then(setPlaylists, () => setPlaylists([]));
  };

  if (way === "new") return <PlaylistDialog format={format} onClose={onClose} />;
  if (way === "feed") return <FeedDialog onClose={onClose} />;
  if (playlist) return <PlaylistTask playlist={playlist} task={format} onClose={onClose} onDone={() => router.push(`/studio/content?tab=${format}s`)} />;
  return (
    <StudioDialog title={way ? "Choose a playlist" : `New ${format}`} width={560} scroll onClose={onClose}>
      <div className="-mx-6 -my-3">
        {way
          ? playlists?.map((p) => (
              <button key={p.id} type="button" onClick={() => setPlaylist(p)} className="flex w-full items-center gap-4 px-6 py-3 text-left hover:bg-hover">
                <span className="h-[54px] w-24 shrink-0 overflow-hidden rounded-lg bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.thumbnail && <img src={p.thumbnail} alt="" className="size-full object-cover" />}
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-base">{p.title}</span>
                  <span className="block text-sm text-muted">{`${p.count} video${p.count === 1 ? "" : "s"}`}</span>
                </span>
              </button>
            ))
          : WAYS[format].map(([key, icon, label, text]) => (
              <button key={key} type="button" onClick={() => choose(key)} className="flex w-full items-center gap-4 px-6 py-4 text-left hover:bg-hover">
                <Icon name={icon} />
                <span className="min-w-0 flex-1">
                  <span className="block text-base">{label}</span>
                  <span className="block text-sm text-muted">{text}</span>
                </span>
                <Icon name="chevronRight" />
              </button>
            ))}
        {playlists?.length === 0 && <p className="py-10 text-center text-sm text-muted">You don&apos;t have a playlist to use yet</p>}
      </div>
    </StudioDialog>
  );
}
