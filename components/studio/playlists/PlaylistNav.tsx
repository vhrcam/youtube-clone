"use client";

import { usePathname } from "next/navigation";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import NavFrame, { NavHead } from "../NavFrame";

export default function PlaylistNav({ playlist }: { playlist: StudioPlaylist }) {
  const pathname = usePathname();
  const { id, title, format } = playlist;
  const base = `/studio/playlist/${id}`;
  return (
    <NavFrame
      items={[
        { label: "Details", href: `${base}/edit`, icon: "edit" },
        { label: "Videos", href: `${base}/videos`, icon: "content" },
        { label: "Insights", href: `${base}/analytics`, icon: "analytics" },
        { label: "Languages", href: `${base}/translations`, icon: "subtitles" },
      ]}
      active={(href) => pathname === href}
    >
      <NavHead
        back={["Channel content", `/studio/content?tab=${format ?? "playlist"}s`]}
        href={`/playlist?list=${id}`}
        image={playlist.image ?? playlist.thumbnail}
        square={playlist.image !== null}
        name={`Your ${format ?? "playlist"}`}
        title={title}
      />
    </NavFrame>
  );
}
