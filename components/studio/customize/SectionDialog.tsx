"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { findVideos, type PickChannel } from "@/lib/actions/endscreens";
import type { Preview } from "@/lib/channelHome";
import { formatViews } from "@/lib/format";
import { DEFAULT_KINDS, FOR_YOU_KINDS, type ForYouKind, type HomeSection, MAX_PICKS, SECTION_LABEL } from "@/lib/homeSections";
import { Box, Check } from "../DetailsForm";
import { ChannelPicker, clock } from "../EditorParts";
import StudioDialog from "../StudioDialog";
import { input, primary, secondary, tab, tabs } from "../styles";

export type Video = { id: string; title: string; thumbnail: string; duration: number; views?: number; channel?: string };
export type Playlist = { id: string; title: string } & Preview;

const field = "mt-1 w-full bg-transparent text-base outline-none placeholder:text-muted";
const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function Search({ value, placeholder, onChange }: { value: string; placeholder: string; onChange: (text: string) => void }) {
  return (
    <label className={`${input} mb-4 flex h-10 items-center gap-2 px-3 text-sm`}>
      <Icon name="search" size={20} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
    </label>
  );
}

export function VideoDialog({
  title,
  videos,
  note,
  empty = "Upload a public video to feature it here",
  anyone = false,
  has = [],
  picked,
  actions,
  onClose,
  onPick,
}: {
  title: string;
  videos: Video[];
  note?: React.ReactNode;
  empty?: string;
  anyone?: boolean;
  has?: string[];
  picked?: string[];
  actions?: React.ReactNode;
  onClose: () => void;
  onPick: (video: Video) => void;
}) {
  const [text, setText] = useState("");
  const [everywhere, setEverywhere] = useState(false);
  const [results, setResults] = useState<Video[]>([]);
  const query = text.trim();
  const found = everywhere ? (query ? results : []) : videos.filter((v) => v.title.toLowerCase().includes(query.toLowerCase()));
  const hint = everywhere ? (query ? "No videos found" : "Search for any video on YouTube") : videos.length ? "No videos found" : empty;

  useEffect(() => {
    if (!everywhere || !query) return;
    const timer = setTimeout(() => findVideos(query).then(setResults, () => {}), 250);
    return () => clearTimeout(timer);
  }, [everywhere, query]);

  return (
    <StudioDialog title={title} width={880} scroll onClose={onClose} actions={actions}>
      {note && <p className="mb-4 text-sm text-muted">{note}</p>}
      {anyone && (
        <div role="tablist" className={`${tabs} mx-0! mb-4 px-0!`}>
          {[false, true].map((all) => (
            <button key={String(all)} type="button" role="tab" aria-selected={everywhere === all} onClick={() => setEverywhere(all)} className={tab(everywhere === all)}>
              {all ? "Search YouTube" : "Your videos"}
            </button>
          ))}
        </div>
      )}
      <Search value={text} placeholder={everywhere ? "Search YouTube" : "Search your videos"} onChange={setText} />
      {!found.length && <p className="py-10 text-center text-sm text-muted">{hint}</p>}
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
        {found.map((v) => (
          <button key={v.id} type="button" disabled={has.includes(v.id)} aria-pressed={picked?.includes(v.id)} onClick={() => onPick(v)} className="group self-start text-left disabled:opacity-60">
            <span className="relative block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.thumbnail} alt="" loading="lazy" className="aspect-video w-full rounded-lg object-cover group-hover:opacity-80" />
              <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs leading-[18px] font-medium text-white">{clock(v.duration)}</span>
              {picked?.includes(v.id) && (
                <span className="absolute inset-0 rounded-lg bg-black/30 ring-2 ring-text ring-inset">
                  <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-text text-bg">
                    <Icon name="check" size={18} />
                  </span>
                </span>
              )}
            </span>
            <span className="mt-2 line-clamp-2 text-sm font-medium">{v.title}</span>
            <span className="mt-0.5 block truncate text-xs text-muted">{has.includes(v.id) ? "Already in this playlist" : (v.channel ?? formatViews(v.views ?? 0))}</span>
          </button>
        ))}
      </div>
    </StudioDialog>
  );
}

export default function SectionDialog({
  section,
  playlists,
  channels,
  onKnown,
  onClose,
  onDone,
}: {
  section: HomeSection;
  playlists: Playlist[];
  channels: PickChannel[];
  onKnown: (channel: PickChannel) => void;
  onClose: () => void;
  onDone: (section: HomeSection) => void;
}) {
  const [s, setS] = useState(section);
  const [text, setText] = useState("");
  const [playlistIds, channelIds, kinds] = [s.playlistIds ?? [], s.channelIds ?? [], s.kinds ?? DEFAULT_KINDS];
  const found = playlists.filter((p) => p.title.toLowerCase().includes(text.trim().toLowerCase()));
  const ready = { playlist: s.playlistId, multiple: s.title?.trim() && playlistIds.length, channels: channelIds.length, foryou: kinds.length }[s.type as string];
  const title = (placeholder: string) => (
    <Box label="Section title" count={s.title?.length ?? 0} max={100}>
      <input autoFocus value={s.title ?? ""} maxLength={100} placeholder={placeholder} onChange={(e) => setS({ ...s, title: e.target.value })} className={field} />
    </Box>
  );

  return (
    <StudioDialog
      title={SECTION_LABEL[s.type]}
      width={640}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={!ready} onClick={() => onDone(s)} className={primary}>
            Done
          </button>
        </>
      }
    >
      {s.type === "foryou" && (
        <>
          <p className="text-sm text-muted">Viewers see a mix of your content based on what they&apos;ve watched. Choose what to include.</p>
          {(Object.keys(FOR_YOU_KINDS) as ForYouKind[]).map((kind) => (
            <Check key={kind} checked={kinds.includes(kind)} onChange={() => setS({ ...s, kinds: toggle(kinds, kind) as ForYouKind[] })} label={FOR_YOU_KINDS[kind]} />
          ))}
          <div className="mt-5 border-t border-studio-border pt-2">
            <Check checked={Boolean(s.recent)} onChange={(recent) => setS({ ...s, recent })} label="Only show content from the last 12 months" />
          </div>
        </>
      )}
      {s.type === "multiple" && <div className="mb-4">{title("Playlists")}</div>}
      {(s.type === "playlist" || s.type === "multiple") && (
        <>
          <Search value={text} placeholder="Search your playlists" onChange={setText} />
          {!found.length && <p className="py-6 text-center text-sm text-muted">{playlists.length ? "No playlists found" : "Create a public playlist on your channel first"}</p>}
          {found.map((p) => {
            const on = s.type === "playlist" ? s.playlistId === p.id : playlistIds.includes(p.id);
            return (
              <label key={p.id} className="-mx-3 flex cursor-pointer items-center gap-4 rounded-lg px-3 py-2 hover:bg-hover">
                <input
                  type={s.type === "playlist" ? "radio" : "checkbox"}
                  checked={on}
                  disabled={!on && playlistIds.length >= MAX_PICKS}
                  onChange={() => setS(s.type === "playlist" ? { ...s, playlistId: p.id } : { ...s, playlistIds: toggle(playlistIds, p.id) })}
                  className="size-[18px] shrink-0 accent-text"
                />
                {p.items[0]?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.items[0].image} alt="" className="h-[50px] w-[88px] shrink-0 rounded-md object-cover" />
                ) : (
                  <span className="h-[50px] w-[88px] shrink-0 rounded-md bg-chip" />
                )}
                <span className="min-w-0 text-sm">
                  <span className="line-clamp-2">{p.title}</span>
                  <span className="text-xs text-muted">{p.count === 1 ? "1 video" : `${p.count} videos`}</span>
                </span>
              </label>
            );
          })}
        </>
      )}
      {s.type === "channels" && (
        <>
          <div className="mb-4">{title(SECTION_LABEL.channels)}</div>
          {channelIds.map((id) => {
            const c = channels.find((x) => x.id === id);
            return (
              <div key={id} className="flex items-center gap-3 py-2">
                <Avatar src={c?.avatar ?? null} name={c?.name ?? "?"} size={32} />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate">{c?.name}</span>
                  <span className="block truncate text-xs text-muted">@{c?.handle}</span>
                </span>
                <button type="button" aria-label={`Remove ${c?.name}`} onClick={() => setS({ ...s, channelIds: toggle(channelIds, id) })} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="close" size={20} />
                </button>
              </div>
            );
          })}
          {channelIds.length < MAX_PICKS && (
            <div className="mt-2">
              <ChannelPicker
                onPick={(c) => {
                  onKnown(c);
                  if (!channelIds.includes(c.id)) setS({ ...s, channelIds: [...channelIds, c.id] });
                }}
              />
            </div>
          )}
        </>
      )}
    </StudioDialog>
  );
}
