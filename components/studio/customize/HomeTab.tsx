"use client";

import { useCallback, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import type { PickChannel } from "@/lib/actions/endscreens";
import type { HomeLayout, Preview } from "@/lib/channelHome";
import { type HomeSection, MAX_SECTIONS, REPEATABLE, SECTION_GROUPS, SECTION_LABEL, type SectionType } from "@/lib/homeSections";
import { clock } from "../EditorParts";
import { Dropdown } from "../insights/Pickers";
import Switch from "../Switch";
import { secondary } from "../styles";
import SectionDialog, { type Playlist, type Video, VideoDialog } from "./SectionDialog";
import { moved, useReorder } from "./useReorder";

export type HomeOptions = { videos: Video[]; playlists: Playlist[]; previews: Partial<Record<SectionType, Preview>> };
type Spot = "trailer" | "featured";

const SPOTS: Record<Spot, { icon: IconName; title: string; add: string }> = {
  trailer: { icon: "trailer", title: "Channel trailer for people who haven't subscribed", add: "Channel trailer" },
  featured: { icon: "spotlight", title: "Featured video for returning subscribers", add: "Spotlight" },
};
const EDITABLE: SectionType[] = ["foryou", "playlist", "multiple", "channels"];
const ROUND: SectionType[] = ["subscriptions", "channels"];
const NOTES: Partial<Record<SectionType, string>> = {
  foryou: "Viewers see a mix of your content based on what they've watched.",
  products: "This section will appear when you enable your channel store on the Shopping page in the Studio.",
};
const row = "group relative flex rounded-lg border border-studio-border";

function Options({ edit, onEdit, onRemove }: { edit?: string | false; onEdit: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const pick = (action: () => void) => () => {
    close();
    action();
  };
  return (
    <div ref={ref} className={`absolute top-1/2 right-2 -translate-y-1/2 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 ${open ? "z-10" : "opacity-0"}`}>
      <button type="button" aria-label="Options" aria-expanded={open} onClick={() => setOpen(!open)} className="flex size-10 items-center justify-center rounded-full bg-bg hover:bg-chip">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-10 right-0 w-52">
          {edit && (
            <MenuItem icon={<Icon name="edit" />} onClick={pick(onEdit)}>
              {edit}
            </MenuItem>
          )}
          <MenuItem icon={<Icon name="trash" />} onClick={pick(onRemove)}>
            Remove section
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}

function Thumb({ image, name, duration, round }: { image: string | null; name: string; duration?: number; round: boolean }) {
  return (
    <span title={name} className={`relative h-11 shrink-0 overflow-hidden bg-chip ${round ? "w-11 rounded-full" : "w-[78px] rounded-md"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && <img src={image} alt="" className="size-full object-cover" />}
      {duration != null && <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs leading-[18px] font-medium text-white">{clock(duration)}</span>}
    </span>
  );
}

export default function HomeTab({ value, options, channels, onChange }: { value: HomeLayout; options: HomeOptions; channels: PickChannel[]; onChange: (fn: (layout: HomeLayout) => HomeLayout) => void }) {
  const { videos, playlists, previews } = options;
  const [known, setKnown] = useState(channels);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [editing, setEditing] = useState<{ at: number; section: HomeSection } | null>(null);
  const setSections = (fn: (sections: HomeSection[]) => HomeSection[]) => onChange((l) => ({ ...l, sections: fn(l.sections) }));
  const { list, dragging, handle } = useReorder<HTMLDivElement>((from, to) => setSections((s) => moved(s, from, to)));
  const { sections } = value;

  const add = (type: SectionType) => {
    if (REPEATABLE.includes(type)) setEditing({ at: sections.length, section: { type } });
    else setSections((s) => [...s, { type }]);
  };

  const preview = (s: HomeSection): Preview | undefined => {
    if (s.type === "playlist") return playlists.find((p) => p.id === s.playlistId);
    const chosen = s.type === "playlists" ? playlists.filter((p) => p.count) : (s.playlistIds ?? []).flatMap((id) => playlists.find((p) => p.id === id) ?? []);
    if (s.type === "playlists" || s.type === "multiple") return { count: chosen.length, items: chosen.slice(0, 5).map((p) => ({ id: p.id, name: p.title, image: p.items[0]?.image ?? null })) };
    if (s.type !== "channels") return previews[s.type];
    const picked = (s.channelIds ?? []).flatMap((id) => known.find((c) => c.id === id) ?? []);
    return { count: picked.length, items: picked.slice(0, 5).map((c) => ({ id: c.id, name: c.name, image: c.avatar })) };
  };

  const name = (s: HomeSection) => {
    const own = s.type === "playlist" ? (playlists.find((p) => p.id === s.playlistId)?.title ?? "") : s.title;
    return own ? (
      <>
        {SECTION_LABEL[s.type]}: <b className="font-medium">{own}</b>
      </>
    ) : (
      <b className="font-medium">{SECTION_LABEL[s.type]}</b>
    );
  };

  return (
    <>
      <section className="flex items-center justify-between gap-6 pt-[30px] pr-2">
        <div>
          <h3 className="text-base leading-[22px] font-medium">Home tab</h3>
          <p className="mt-2 text-sm leading-5 text-muted">Show your channel home tab to highlight &amp; showcase content for your audience</p>
        </div>
        <Switch label="Home tab" on={value.home} onChange={() => onChange((l) => ({ ...l, home: !l.home }))} />
      </section>
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div>
            <h3 className="text-base leading-[22px] font-medium">Layout</h3>
            <p className="text-sm leading-5 text-muted">Customize the layout of your channel homepage with up to {MAX_SECTIONS} sections</p>
          </div>
          <Dropdown
            className={secondary}
            panel="right-0 w-64"
            label={
              <>
                <Icon name="add" />
                Add section
              </>
            }
          >
            {(close) => {
              const item = (key: string, label: string, used: boolean, pick: () => void) => (
                <button
                  key={key}
                  type="button"
                  role="menuitem"
                  disabled={used}
                  onClick={() => {
                    close();
                    pick();
                  }}
                  className="flex h-10 w-full items-center px-4 text-sm hover:bg-hover disabled:text-muted disabled:hover:bg-transparent"
                >
                  {label}
                </button>
              );
              const full = sections.length >= MAX_SECTIONS;
              const heading = (text: string) => <p className="px-4 pt-3 pb-1 text-xs font-medium text-muted">{text}</p>;
              return (
                <>
                  {heading("Video spotlight")}
                  {(Object.keys(SPOTS) as Spot[]).map((key) => item(key, SPOTS[key].add, value[key] != null, () => setSpot(key)))}
                  {SECTION_GROUPS.map(([group, types]) => (
                    <div key={group}>
                      {heading(group)}
                      {types.map((type) => item(type, SECTION_LABEL[type], full || (!REPEATABLE.includes(type) && sections.some((s) => s.type === type)), () => add(type)))}
                    </div>
                  ))}
                </>
              );
            }}
          </Dropdown>
        </div>
        <div className="mt-3.5 space-y-1.5">
          {(Object.keys(SPOTS) as Spot[])
            .filter((key) => value[key])
            .map((key) => {
              const video = videos.find((v) => v.id === value[key]);
              return (
                <div key={key} className={`${row} pt-4 pr-14 pb-[21px] pl-3.5`}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-chip">
                    <Icon name={SPOTS[key].icon} />
                  </span>
                  <div className="ml-3.5 min-w-0 flex-1">
                    <h4 className="text-base leading-[22px]">{SPOTS[key].title}</h4>
                    <div className="mt-[11px] flex flex-wrap gap-x-4 gap-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {video ? <img src={video.thumbnail} alt="" className="h-[90px] w-40 shrink-0 rounded-md object-cover" /> : <span className="h-[90px] w-40 shrink-0 rounded-md bg-chip" />}
                      <div className="min-w-40 flex-1 text-sm">
                        <p className="text-xs leading-4 text-muted">Video title</p>
                        <p className="mt-0.5 line-clamp-3 leading-5">{video?.title ?? "This video isn't public anymore"}</p>
                      </div>
                    </div>
                  </div>
                  <Options edit="Change video" onEdit={() => setSpot(key)} onRemove={() => onChange((l) => ({ ...l, [key]: null }))} />
                </div>
              );
            })}
        </div>
        <div ref={list} className="mt-3 space-y-3">
          {sections.map((s, i) => {
            const shown = preview(s);
            const note = s.type === "products" && shown?.count ? undefined : NOTES[s.type];
            return (
              <div key={i} className={`${row} min-h-[78px] items-center py-4 pr-14 ${dragging === i ? "bg-chip" : ""}`}>
                <button type="button" data-handle aria-label={`Move ${SECTION_LABEL[s.type]}`} {...handle(i)} className="flex h-9 w-16 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing">
                  <Icon name="drag" />
                </button>
                <div className="min-w-0 flex-1 text-sm leading-5">
                  <p className="truncate">
                    {name(s)} {shown && `(${shown.count})`}
                  </p>
                  {note && <p className="mt-1 text-muted">{note}</p>}
                  {Boolean(shown?.items.length) && (
                    <div className="mt-2.5 flex gap-4 overflow-hidden">
                      {shown!.items.map((item) => (
                        <Thumb key={item.id} {...item} round={ROUND.includes(s.type)} />
                      ))}
                    </div>
                  )}
                </div>
                <Options
                  edit={EDITABLE.includes(s.type) && (s.type === "foryou" ? "More settings" : "Edit section")}
                  onEdit={() => setEditing({ at: i, section: s })}
                  onRemove={() => setSections((list) => list.filter((_, j) => j !== i))}
                />
              </div>
            );
          })}
        </div>
      </section>
      {spot && (
        <VideoDialog
          title="Choose a video"
          videos={videos}
          onClose={() => setSpot(null)}
          onPick={(id) => {
            onChange((l) => ({ ...l, [spot]: id }));
            setSpot(null);
          }}
        />
      )}
      {editing && (
        <SectionDialog
          section={editing.section}
          playlists={playlists}
          channels={known}
          onKnown={(c) => setKnown((list) => [...list, c])}
          onClose={() => setEditing(null)}
          onDone={(section) => {
            setSections((list) => [...list.slice(0, editing.at), section, ...list.slice(editing.at + 1)]);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
