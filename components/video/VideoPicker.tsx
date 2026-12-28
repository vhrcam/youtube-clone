"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Spinner } from "@/components/comments/Comments";
import { Icon } from "@/components/icons";
import Thumbnail from "@/components/video/Thumbnail";
import Modal from "@/components/watch/Modal";
import { pickVideos } from "@/lib/actions/playlists";
import { formatViews } from "@/lib/format";
import { videoIdFrom } from "@/lib/links";
import type { PickerVideo } from "@/lib/picker";

const TABS = { search: "Video search", url: "URL", uploads: "Your YouTube videos" } as const;
export type PickerTab = keyof typeof TABS;

const FIELD = "h-10 w-full rounded-full border border-input-border bg-input pr-4 pl-11 text-base outline-none placeholder:text-muted focus:border-blue";

type Props = {
  title: string;
  searchHint: string;
  single?: boolean;
  has?: string[];
  onPick: (videos: PickerVideo[]) => void | Promise<void>;
  onClose: () => void;
};

export default function VideoPicker({ title, searchHint, single = false, has = [], onPick, onClose }: Props) {
  const [tab, setTab] = useState<PickerTab>("search");
  const [text, setText] = useState({ search: "", url: "", uploads: "" });
  const [found, setFound] = useState<{ tab: PickerTab; query: string; videos: PickerVideo[] } | null>(null);
  const [picked, setPicked] = useState<PickerVideo[]>([]);
  const [busy, setBusy] = useState(false);
  const query = text[tab].trim();
  const ready = tab === "uploads" || (tab === "url" ? videoIdFrom(query) !== null : query !== "");
  const videos = ready && found?.tab === tab ? found.videos : null;
  const isPicked = (id: string) => picked.some((p) => p.id === id);
  const pick = (video: PickerVideo) => setPicked(single ? [video] : [...picked, video]);

  const show = useEffectEvent((next: PickerVideo[]) => {
    setFound({ tab, query, videos: next });
    const [video] = next;
    if (tab === "url" && video && !has.includes(video.id) && !isPicked(video.id)) pick(video);
  });

  useEffect(() => {
    if (!ready) return;
    let open = true;
    const timer = setTimeout(
      () =>
        pickVideos(tab, query)
          .catch(() => [])
          .then((next) => open && show(next)),
      tab === "search" ? 250 : 0,
    );
    return () => {
      open = false;
      clearTimeout(timer);
    };
  }, [tab, query, ready]);

  const add = async () => {
    setBusy(true);
    await onPick(picked);
    setBusy(false);
  };

  const hint = {
    search: query ? "No results found" : searchHint,
    url: ready ? "We couldn't find that video" : "If your URL is correct, you'll see a video preview here",
    uploads: "You haven't uploaded any videos yet",
  }[tab];

  return (
    <Modal label={title} onClose={onClose} className="flex h-[640px] w-[1000px] flex-col">
      <div className="flex shrink-0 items-center justify-between pt-3 pr-4 pl-6">
        <h2 className="text-xl leading-7 font-semibold">{title}</h2>
        <button aria-label="Close" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press">
          <Icon name="close" />
        </button>
      </div>
      <div role="tablist" className="flex shrink-0 gap-6 border-b border-divider px-6">
        {(Object.keys(TABS) as PickerTab[]).map((key) => (
          <button
            key={key}
            role="tab"
            aria-selected={key === tab}
            onClick={() => setTab(key)}
            className={`h-12 shrink-0 border-b-2 text-sm font-medium ${key === tab ? "border-text" : "border-transparent text-muted hover:border-muted"}`}
          >
            {TABS[key]}
          </button>
        ))}
      </div>
      {tab !== "uploads" && (
        <div className="relative shrink-0 px-6 pt-4">
          <Icon name={tab === "url" ? "link" : "search"} size={20} className="absolute top-[26px] left-10 text-muted" />
          <input
            key={tab}
            autoFocus
            type={tab === "url" ? "url" : "text"}
            value={text[tab]}
            onChange={(e) => setText({ ...text, [tab]: e.target.value })}
            aria-label={tab === "url" ? "YouTube URL" : "Search"}
            placeholder={tab === "url" ? "Paste a YouTube URL" : "Search"}
            className={FIELD}
          />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-6">
        {ready && !videos ? (
          <Spinner />
        ) : videos?.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(200px,calc(50%-8px)),1fr))] gap-x-4 gap-y-6">
            {videos.map((v) => {
              const on = isPicked(v.id);
              const added = has.includes(v.id);
              return (
                <button
                  key={v.id}
                  aria-pressed={on}
                  disabled={added}
                  title={v.title}
                  onClick={() => (on ? setPicked(picked.filter((p) => p.id !== v.id)) : pick(v))}
                  className="self-start text-left disabled:opacity-60"
                >
                  <span className="relative block">
                    <Thumbnail src={v.thumbnail} duration={v.duration} progress={null} />
                    {on && (
                      <span className="absolute inset-0 rounded-xl bg-blue/20 ring-[3px] ring-blue ring-inset">
                        <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-blue text-bg">
                          <Icon name="check" size={18} />
                        </span>
                      </span>
                    )}
                  </span>
                  <span translate="no" className="mt-2 line-clamp-2 text-sm leading-5 font-medium">{v.title}</span>
                  <span className="mt-0.5 block truncate text-xs leading-[18px] text-muted">{added ? "Already in this playlist" : `${v.channel} • ${formatViews(v.views)}`}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="pt-16 text-center text-sm text-muted">{hint}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 border-t border-divider px-6 py-3">
        <span className="mr-auto text-sm text-muted">{!single && picked.length > 0 && `${picked.length} selected`}</span>
        <button onClick={onClose} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
          Cancel
        </button>
        <button disabled={busy || !picked.length} onClick={add} className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text disabled:bg-chip disabled:text-muted">
          {title}
        </button>
      </div>
    </Modal>
  );
}
