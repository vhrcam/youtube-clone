"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import type { PickChannel } from "@/lib/actions/endscreens";
import { saveHomeTab } from "@/lib/actions/homeTab";
import { formatViews } from "@/lib/format";
import { MAX_FEATURED_CHANNELS, MAX_SECTIONS, REPEATABLE, SECTION_LABEL, SECTION_TYPES, type HomeSection } from "@/lib/homeSections";
import CustomizeTabs from "./CustomizeTabs";
import { ChannelPicker, clock } from "./EditorParts";

type Video = { id: string; title: string; thumbnail: string; duration: number; views: number };
type Playlist = { id: string; title: string; count: number };
type Layout = { trailer: string | null; featured: string | null; sections: HomeSection[] };

function VideoChooser({ videos, onPick, onClose }: { videos: Video[]; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Choose a video" className="flex max-h-[80vh] w-[min(640px,100%)] flex-col rounded-lg bg-studio-card shadow-xl">
        <div className="flex items-center justify-between border-b border-studio-border py-3 pr-3 pl-6">
          <h2 className="text-xl font-medium">Choose a video</h2>
          <button onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="overflow-y-auto p-3">
          {!videos.length && <p className="p-3 text-sm text-muted">Upload a public video to feature it here.</p>}
          {videos.map((v) => (
            <button key={v.id} onClick={() => onPick(v.id)} className="flex w-full items-center gap-4 rounded px-3 py-2 text-left hover:bg-hover">
              <span className="relative w-[160px] shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.thumbnail} alt="" className="aspect-video w-full rounded object-cover" />
                <span className="absolute right-1 bottom-1 rounded-sm bg-black/80 px-1 text-[11px] leading-4 text-white">{clock(v.duration)}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[15px]">{v.title}</span>
                <span className="block text-xs text-muted">{formatViews(v.views)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Spotlight({ title, help, video, onChoose, onRemove }: { title: string; help: string; video: Video | undefined; onChoose: () => void; onRemove: () => void }) {
  return (
    <div className="border-b border-studio-border py-5 last:border-0">
      <h4 className="text-[15px]">{title}</h4>
      <p className="mt-1 max-w-[640px] text-[13px] text-muted">{help}</p>
      {video ? (
        <div className="mt-4 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={video.thumbnail} alt="" className="aspect-video w-[160px] shrink-0 rounded object-cover" />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[15px]">{video.title}</p>
            <div className="mt-2 flex gap-2">
              <button onClick={onChoose} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                Change
              </button>
              <button onClick={onRemove} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button onClick={onChoose} className="mt-3 flex h-9 items-center gap-1 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
          <Icon name="add" size={20} />
          Add
        </button>
      )}
    </div>
  );
}

export default function CustomizeHome({ handle, initial, videos, playlists, channels }: { handle: string; initial: Layout; videos: Video[]; playlists: Playlist[]; channels: PickChannel[] }) {
  const router = useRouter();
  const [layout, setLayout] = useState(initial);
  const [choosing, setChoosing] = useState<"trailer" | "featured" | null>(null);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [known, setKnown] = useState(channels);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(layout) !== JSON.stringify(initial);
  const byId = new Map(videos.map((v) => [v.id, v]));
  const setSections = (fn: (s: HomeSection[]) => HomeSection[]) => setLayout((l) => ({ ...l, sections: fn(l.sections) }));
  const patch = (i: number, p: Partial<HomeSection>) => setSections((list) => list.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const move = (i: number, dir: number) =>
    setSections((list) => {
      const next = [...list];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  const add = (type: HomeSection["type"]) => {
    const section: HomeSection = type === "playlist" ? { type, playlistId: playlists[0]?.id } : type === "channels" ? { type, channelIds: [] } : { type };
    setSections((list) => [...list, section]);
    if (type === "channels" || type === "playlist") setOpen(layout.sections.length);
    setMenu(false);
  };

  const publish = async () => {
    setSaving(true);
    const res = await saveHomeTab(layout);
    setSaving(false);
    if ("error" in res) return toast(res.error ?? "Couldn't publish your changes");
    toast("Changes published");
    router.refresh();
  };

  const label = (s: HomeSection) => {
    if (s.type === "playlist") return `${SECTION_LABEL.playlist}: ${playlists.find((p) => p.id === s.playlistId)?.title ?? "Choose a playlist"}`;
    if (s.type === "channels") return `${s.title || SECTION_LABEL.channels} (${s.channelIds?.length ?? 0})`;
    return SECTION_LABEL[s.type];
  };

  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[25px] font-medium">Channel customization</h1>
        <div className="flex gap-2">
          <Link href={`/@${handle}`} className="flex h-9 items-center rounded-sm px-4 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
            View channel
          </Link>
          <button disabled={!dirty} onClick={() => setLayout(initial)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover disabled:text-muted disabled:hover:bg-transparent">
            Cancel
          </button>
          <button disabled={!dirty || saving} onClick={publish} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
            Publish
          </button>
        </div>
      </div>
      <CustomizeTabs active="home" />
      <div className="max-w-[900px]">
        <section className="border-b border-studio-border pt-6 pb-2">
          <h3 className="text-[15px] font-medium">Video spotlight</h3>
          <p className="mt-1 text-[13px] text-muted">Add a video to the top of your channel homepage</p>
          <Spotlight
            title="Channel trailer for people who haven't subscribed"
            help="Share a preview of your channel with people who haven't subscribed yet."
            video={layout.trailer ? byId.get(layout.trailer) : undefined}
            onChoose={() => setChoosing("trailer")}
            onRemove={() => setLayout((l) => ({ ...l, trailer: null }))}
          />
          <Spotlight
            title="Featured video for returning subscribers"
            help="Highlight a video for your subscribers to watch. This video won't be shown again at the top of your page for subscribers who have watched it."
            video={layout.featured ? byId.get(layout.featured) : undefined}
            onChoose={() => setChoosing("featured")}
            onRemove={() => setLayout((l) => ({ ...l, featured: null }))}
          />
        </section>
        <section className="py-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-[15px] font-medium">
                Featured sections ({layout.sections.length}/{MAX_SECTIONS})
              </h3>
              <p className="mt-1 text-[13px] text-muted">Customize the layout of your channel homepage with up to {MAX_SECTIONS} sections.</p>
            </div>
            <div className="relative">
              <button disabled={layout.sections.length >= MAX_SECTIONS} onClick={() => setMenu((m) => !m)} className="flex h-9 items-center gap-1 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent">
                <Icon name="add" size={20} />
                Add section
              </button>
              {menu && (
                <div className="absolute top-10 right-0 z-10 w-60 rounded-lg bg-studio-card py-2 shadow-xl ring-1 ring-studio-border">
                  {SECTION_TYPES.map((t) => (
                    <button
                      key={t}
                      disabled={!REPEATABLE.includes(t) && layout.sections.some((s) => s.type === t)}
                      onClick={() => add(t)}
                      className="block w-full px-4 py-2 text-left text-sm hover:bg-hover disabled:text-muted disabled:hover:bg-transparent"
                    >
                      {SECTION_LABEL[t]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {layout.sections.map((s, i) => (
              <div key={i} className="rounded border border-studio-border">
                <div className="flex items-center gap-2 py-1 pr-1 pl-4">
                  <span className="min-w-0 flex-1 truncate text-[15px]">{label(s)}</span>
                  {(s.type === "playlist" || s.type === "channels") && (
                    <button onClick={() => setOpen(open === i ? null : i)} aria-label="Edit section" className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                      <Icon name="edit" size={20} />
                    </button>
                  )}
                  <button disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" className="flex size-9 items-center justify-center rounded-full hover:bg-hover disabled:text-muted/50 disabled:hover:bg-transparent">
                    <Icon name="chevronUp" size={20} />
                  </button>
                  <button disabled={i === layout.sections.length - 1} onClick={() => move(i, 1)} aria-label="Move down" className="flex size-9 items-center justify-center rounded-full hover:bg-hover disabled:text-muted/50 disabled:hover:bg-transparent">
                    <Icon name="chevronDown" size={20} />
                  </button>
                  <button
                    onClick={() => {
                      setSections((list) => list.filter((_, j) => j !== i));
                      setOpen(null);
                    }}
                    aria-label="Remove section"
                    className="flex size-9 items-center justify-center rounded-full hover:bg-hover"
                  >
                    <Icon name="trash" size={20} />
                  </button>
                </div>
                {open === i && s.type === "playlist" && (
                  <div className="border-t border-studio-border px-4 py-3">
                    {playlists.length ? (
                      <select value={s.playlistId ?? ""} onChange={(e) => patch(i, { playlistId: e.target.value })} className="h-10 w-full rounded border border-studio-border bg-transparent px-2 text-[15px]">
                        {playlists.map((p) => (
                          <option key={p.id} value={p.id} className="bg-studio-card">
                            {p.title} ({p.count})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-sm text-muted">Create a public playlist on your channel first.</p>
                    )}
                  </div>
                )}
                {open === i && s.type === "channels" && (
                  <div className="space-y-3 border-t border-studio-border px-4 py-3">
                    <label className="block rounded border border-studio-border px-3 pt-2 pb-2 focus-within:border-blue">
                      <span className="block text-xs text-muted">Section title</span>
                      <input value={s.title ?? ""} maxLength={30} onChange={(e) => patch(i, { title: e.target.value })} placeholder={SECTION_LABEL.channels} className="mt-1 w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(s.channelIds ?? []).map((id) => {
                        const c = known.find((k) => k.id === id);
                        return (
                          <span key={id} className="flex h-8 items-center gap-2 rounded-full bg-chip pr-1 pl-1">
                            <Avatar src={c?.avatar ?? null} name={c?.name ?? "?"} size={24} />
                            <span className="text-sm">{c?.name ?? id}</span>
                            <button onClick={() => patch(i, { channelIds: s.channelIds!.filter((x) => x !== id) })} aria-label={`Remove ${c?.name ?? "channel"}`} className="flex size-6 items-center justify-center rounded-full hover:bg-hover">
                              <Icon name="close" size={16} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                    {(s.channelIds?.length ?? 0) < MAX_FEATURED_CHANNELS && (
                      <ChannelPicker
                        known={[]}
                        onPick={(c) => {
                          setKnown((k) => [...k, c]);
                          if (!s.channelIds?.includes(c.id)) patch(i, { channelIds: [...(s.channelIds ?? []), c.id] });
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
            {!layout.sections.length && <p className="py-4 text-sm text-muted">Your channel homepage only shows the video spotlight. Add a section to show more.</p>}
          </div>
        </section>
      </div>
      {choosing && (
        <VideoChooser
          videos={videos}
          onClose={() => setChoosing(null)}
          onPick={(id) => {
            setLayout((l) => ({ ...l, [choosing]: id }));
            setChoosing(null);
          }}
        />
      )}
    </div>
  );
}
