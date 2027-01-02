"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SORTS } from "@/components/playlist/labels";
import { toast } from "@/components/Toast";
import { saveStudioPlaylist } from "@/lib/actions/studioPlaylists";
import { LANGUAGES } from "@/lib/languages";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import CopyLink from "../CopyLink";
import type { Picked } from "../customize/ImagePick";
import Select from "../Select";
import { primary, secondary } from "../styles";
import { invalid, PodcastImage, TextFields, VISIBILITIES } from "./fields";
import FeedSettings from "./FeedSettings";
import PlaylistOptions from "./PlaylistOptions";

export default function EditPlaylist({ playlist }: { playlist: StudioPlaylist }) {
  const router = useRouter();
  const { title, description, visibility, sort, language, format, ranked, feed } = playlist;
  const initial = { title, description, visibility, sort, language: language ?? "", episodes: feed?.visibility ?? "private", paid: feed?.paid ?? false };
  const [value, setValue] = useState(initial);
  const [image, setImage] = useState<Picked | null>(null);
  const [saving, setSaving] = useState(false);
  const changes = Object.entries(value).filter(([key, v]) => v !== initial[key as keyof typeof initial]);
  const dirty = changes.length > 0 || image !== null;
  const picture = image?.url ?? playlist.image;
  const podcast = format === "podcast";

  const save = async () => {
    setSaving(true);
    const form = new FormData();
    form.set("details", JSON.stringify(Object.fromEntries(changes)));
    if (image) form.set("image", image.file);
    const result = await saveStudioPlaylist(playlist.id, form).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    toast("error" in result ? result.error : "Changes saved");
  };

  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-[32px] leading-10 font-bold">{`${podcast ? "Podcast" : format ? "Course" : "Playlist"} details`}</h1>
        <button
          type="button"
          disabled={!dirty}
          onClick={() => {
            setValue(initial);
            setImage(null);
          }}
          className={secondary}
        >
          Undo changes
        </button>
        <button type="button" disabled={!dirty || saving || invalid(value) || (podcast && !picture)} onClick={save} className={primary}>
          Save
        </button>
        <PlaylistOptions playlist={playlist} side="right" onDeleted={() => router.push("/studio/content?tab=playlists")} />
      </div>
      <div className="mt-6 flex flex-col gap-6 xl:flex-row">
        <div className="min-w-0 flex-1 space-y-6">
          <TextFields value={value} rows={8} onChange={setValue} />
          {podcast && (
            <>
              <PodcastImage url={picture} onPick={setImage} />
              {!picture && <p className="text-sm text-[#cc0000] dark:text-[#ff4e45]">To edit your podcast details, add a square podcast thumbnail.</p>}
            </>
          )}
          {feed && <FeedSettings id={playlist.id} url={feed.url} value={value} onChange={({ episodes, paid }) => setValue({ ...value, episodes, paid })} />}
        </div>
        <aside className="w-full shrink-0 space-y-6 xl:w-[352px]">
          <div className="overflow-hidden rounded-lg bg-chip">
            <div className="flex aspect-video items-center justify-center bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {(picture ?? playlist.thumbnail) && <img src={(picture ?? playlist.thumbnail)!} alt="" className="size-full object-contain" />}
            </div>
            <div className="p-4">
              <CopyLink label={podcast ? "Podcast link" : format ? "Course link" : "Playlist link"} path={`/playlist?list=${playlist.id}`} />
            </div>
          </div>
          <Select label="Visibility" value={value.visibility} options={VISIBILITIES} onChange={(v) => setValue({ ...value, visibility: v })} />
          <Select label="Default video order" value={value.sort} options={SORTS.filter(([key]) => key !== "votes" || ranked)} onChange={(v) => setValue({ ...value, sort: v })} />
          <Select label="Language" value={value.language} options={LANGUAGES} onChange={(v) => setValue({ ...value, language: v })} />
        </aside>
      </div>
    </div>
  );
}
