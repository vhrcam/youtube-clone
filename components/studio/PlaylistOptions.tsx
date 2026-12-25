"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { setPlaylistFormat } from "@/lib/actions/studio";
import { useCan } from "./Access";

type Format = "podcast" | "course" | null;

const CHOICES: [Format, string, string][] = [
  ["podcast", "Set as podcast", "Playlist set as podcast"],
  ["course", "Set as course", "Playlist set as course"],
  [null, "Set as playlist", "Podcast or course set back to playlist"],
];

export default function PlaylistOptions({ id, format }: { id: string; format: Format }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative">
      <button aria-label="Options" title="Options" onClick={() => setOpen(!open)} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-9 right-0 w-max min-w-[200px]">
          <MenuItem href={`/playlist?list=${id}`} icon={<Icon name="playlists" />}>
            View on YouTube
          </MenuItem>
          {CHOICES.filter(([f]) => canEdit && f !== format).map(([f, label, done]) => (
            <MenuItem
              key={label}
              icon={<Icon name={f === "podcast" ? "podcasts" : f === "course" ? "courses" : "playlists"} />}
              onClick={async () => {
                close();
                await setPlaylistFormat(id, f);
                toast(done);
                router.refresh();
              }}
            >
              {label}
            </MenuItem>
          ))}
        </MenuPanel>
      )}
    </div>
  );
}
