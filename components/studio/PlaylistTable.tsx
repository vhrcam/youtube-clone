"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { formatDate } from "@/lib/format";
import type { StudioPlaylist } from "@/lib/studio";
import usePages from "./Pager";
import PlaylistOptions from "./PlaylistOptions";

const VISIBILITY: Record<string, [IconName, string]> = {
  public: ["public", "Public"],
  unlisted: ["unlisted", "Unlisted"],
  private: ["lock", "Private"],
};

const TYPES = { podcast: "Podcast", course: "Course" };

export default function PlaylistTable({ playlists, podcasts = false }: { playlists: StudioPlaylist[]; podcasts?: boolean }) {
  const { shown, pager } = usePages(playlists);
  if (!playlists.length) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <Icon name={podcasts ? "podcasts" : "playlists"} size={96} className="text-muted" />
        <p className="mt-6 text-base">{podcasts ? "No podcasts yet" : "No playlists yet"}</p>
        <p className="mt-1 text-sm text-muted">
          {podcasts ? "Set a playlist as a podcast from the Playlists tab." : "Save a video to a new playlist from its watch page to create one."}
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="-mx-8 overflow-x-auto">
        <table className="w-full min-w-[800px] border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className="pl-8 font-medium">Playlist</th>
              <th className="w-32 font-medium">Type</th>
              <th className="w-32 font-medium">Visibility</th>
              <th className="w-36 font-medium">Last updated</th>
              <th className="w-28 text-right font-medium">Video count</th>
              <th className="w-20 pr-8" />
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const vis = VISIBILITY[p.visibility] ?? VISIBILITY.private;
              return (
                <tr key={p.id} className="h-[92px] border-b border-studio-border hover:bg-chip/50">
                  <td className="py-3 pr-4 pl-8">
                    <Link href={`/playlist?list=${p.id}`} className="flex items-center gap-4">
                      <span className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded bg-black">
                        {p.thumbnail && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.thumbnail} alt="" className="size-full object-cover" />
                        )}
                        <span className="absolute inset-y-0 right-0 flex w-12 flex-col items-center justify-center bg-black/70 text-xs text-white">
                          {p.count}
                          <Icon name="playlists" size={16} />
                        </span>
                      </span>
                      <span className="line-clamp-2 hover:underline">{p.title}</span>
                    </Link>
                  </td>
                  <td>{p.format ? TYPES[p.format] : "Playlist"}</td>
                  <td>
                    <span className="flex items-center gap-2">
                      <Icon name={vis[0]} size={20} />
                      {vis[1]}
                    </span>
                  </td>
                  <td>{formatDate(p.updatedAt)}</td>
                  <td className="text-right">{p.count}</td>
                  <td className="pr-6">
                    <div className="flex justify-end">
                      <PlaylistOptions id={p.id} format={p.format} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pager}
    </>
  );
}
