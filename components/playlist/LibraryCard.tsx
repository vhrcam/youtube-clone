import PlaylistCard from "@/components/video/PlaylistCard";
import type { PlaylistCard as Card } from "@/lib/playlists";
import { PlaylistIcon } from "./icons";

const UNITS = { course: "lesson", podcast: "episode" } as const;

export default function LibraryCard({ card, showOwner }: { card: Card; showOwner: boolean }) {
  return (
    <div className="min-w-0">
      <PlaylistCard playlist={card} showOwner={showOwner} unit={card.format ? UNITS[card.format] : "video"} />
      {card.completed && (
        <p className="mt-2 flex w-fit items-center gap-1 rounded bg-chip px-1.5 py-0.5 text-xs leading-[18px] font-medium">
          <PlaylistIcon name="trophy" className="size-4" />
          Completed
        </p>
      )}
    </div>
  );
}
