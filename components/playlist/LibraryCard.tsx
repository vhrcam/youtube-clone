import PlaylistCard from "@/components/video/PlaylistCard";
import type { PlaylistCard as Card } from "@/lib/playlists";
import { PlaylistIcon } from "./icons";

export default function LibraryCard({ card, saved, now }: { card: Card; saved: boolean; now: number }) {
  return (
    <div className="min-w-0">
      <PlaylistCard playlist={card} by={saved ? "owner" : "visibility"} now={now} />
      {card.completed && (
        <p className="mt-2 flex w-fit items-center gap-1 rounded bg-chip px-1.5 py-0.5 text-xs leading-[18px] font-medium">
          <PlaylistIcon name="trophy" className="size-4" />
          Completed
        </p>
      )}
    </div>
  );
}
