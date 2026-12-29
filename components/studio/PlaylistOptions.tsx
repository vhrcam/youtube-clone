"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { setPlaylistFormat } from "@/lib/actions/studio";
import { useCan } from "./Access";
import ActionMenu from "./ActionMenu";

type Format = "podcast" | "course" | null;

const CHOICES: [Format, string, string][] = [
  ["podcast", "Set as podcast", "Playlist set as podcast"],
  ["course", "Set as course", "Playlist set as course"],
  [null, "Set as playlist", "Podcast or course set back to playlist"],
];

export default function PlaylistOptions({ id, format }: { id: string; format: Format }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  return (
    <ActionMenu label="Options" trigger={<Icon name="more" />} align="right" className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
      <MenuItem href={`/playlist?list=${id}`} icon={<Icon name="playlists" />}>
        View on YouTube
      </MenuItem>
      {CHOICES.filter(([f]) => canEdit && f !== format).map(([f, label, done]) => (
        <MenuItem
          key={label}
          icon={<Icon name={f === "podcast" ? "podcasts" : f === "course" ? "courses" : "playlists"} />}
          onClick={async () => {
            await setPlaylistFormat(id, f);
            toast(done);
            router.refresh();
          }}
        >
          {label}
        </MenuItem>
      ))}
    </ActionMenu>
  );
}
