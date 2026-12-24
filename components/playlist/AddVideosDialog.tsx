"use client";

import { toast } from "@/components/Toast";
import VideoPicker from "@/components/video/VideoPicker";
import { addVideos } from "@/lib/actions/playlists";

export default function AddVideosDialog({ list, has, onAdded, onClose }: { list: string; has: string[]; onAdded: (title: string) => void; onClose: () => void }) {
  return (
    <VideoPicker
      title="Add videos"
      searchHint="Search for videos to add to this playlist"
      has={has}
      onClose={onClose}
      onPick={async (videos) => {
        const title = await addVideos(list, videos.map((v) => v.id)).catch(() => null);
        if (title === null) toast("Something went wrong");
        else onAdded(title);
      }}
    />
  );
}
