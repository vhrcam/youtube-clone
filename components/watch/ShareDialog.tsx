"use client";

import { useEffect, useRef, useState } from "react";
import { playerStore } from "@/components/player/store";
import { PlaylistIcon } from "@/components/playlist/icons";
import { toast } from "@/components/Toast";
import { shareInfo } from "@/lib/actions/watch";
import { formatDuration } from "@/lib/format";
import EmbedDialog from "./EmbedDialog";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";
import Modal, { CloseButton } from "./Modal";
import { SHARE_ICONS } from "./shareIcons";

type Info = { title: string; description: string; embeddable?: boolean };

const enc = encodeURIComponent;

const TARGETS: { name: string; href: (url: string, info: Info, thumb: string) => string }[] = [
  { name: "WhatsApp", href: (u) => `https://wa.me/?text=${enc(u)}` },
  { name: "Facebook", href: (u) => `https://www.facebook.com/sharer/sharer.php?u=${enc(u)}` },
  { name: "X", href: (u, i) => `https://twitter.com/intent/tweet?url=${enc(u)}&text=${enc(i.title)}` },
  { name: "Messages", href: (u) => `https://messages.google.com/web/share?text=${enc(u)}` },
  { name: "Email", href: (u) => `mailto:?body=${enc(u)}` },
  { name: "Reddit", href: (u, i) => `https://www.reddit.com/submit?url=${enc(u)}&title=${enc(i.title)}` },
  { name: "Pinterest", href: (u, i, t) => `https://pinterest.com/pin/create/button/?url=${enc(u)}&description=${enc(i.title)}&is_video=true&media=${enc(t)}` },
  { name: "LinkedIn", href: (u, i) => `https://www.linkedin.com/shareArticle?url=${enc(u)}&title=${enc(i.title)}&summary=${enc(i.description)}` },
];

function parseTime(text: string) {
  const parts = text.trim().split(":");
  if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((total, p) => total * 60 + Number(p), 0);
}

export default function ShareDialog({
  videoId,
  short,
  playlist,
  clip,
  post,
  start,
  onClose,
}: {
  videoId?: string;
  short?: boolean;
  clip?: { id: string; title: string };
  playlist?: { id: string; title: string; thumbnail: string | null; invite?: () => void };
  post?: { id: string; title: string; image: string | null };
  start?: number;
  onClose: () => void;
}) {
  const playing = playerStore.get().video;
  const [info, setInfo] = useState<Info>({
    title: clip?.title ?? playlist?.title ?? post?.title ?? "",
    description: "",
    embeddable: playing?.id === videoId ? playing?.embeddable : undefined,
  });
  const [startAt, setStartAt] = useState(false);
  const [time, setTime] = useState(Math.floor(start ?? 0));
  const [text, setText] = useState(formatDuration(start ?? 0));
  const [edges, setEdges] = useState({ left: false, right: false });
  const [embed, setEmbed] = useState(false);
  const embeddable = Boolean(videoId) && !short && !clip && !playlist && info.embeddable !== false;
  const row = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const url = playlist
    ? `${location.origin}/playlist?list=${playlist.id}`
    : post
      ? `${location.origin}/post/${post.id}`
      : clip
        ? `${location.origin}/clip/${clip.id}`
        : short
          ? `${location.origin}/shorts/${videoId}`
          : `${location.origin}/watch?v=${videoId}${startAt && time > 0 ? `&t=${time}` : ""}`;
  const image = playlist ? playlist.thumbnail : post ? post.image : `/vi/${videoId}/hq720.jpg`;
  const thumb = image ? location.origin + image : "";

  useEffect(() => {
    if (videoId) shareInfo(videoId).then((i) => i && setInfo(clip ? { ...i, title: clip.title } : i));
  }, [videoId, clip]);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }, [url]);

  const measure = () => {
    const el = row.current;
    if (el) setEdges({ left: el.scrollLeft > 0, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
  };

  useEffect(measure, []);

  const page = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * (row.current.clientWidth - 70), behavior: "smooth" });

  const open = (href: string) => {
    if (href.startsWith("mailto:")) window.location.assign(href);
    else window.open(href, "_blank", "popup,noopener,noreferrer,width=600,height=600");
  };

  const commitTime = () => {
    const t = parseTime(text);
    if (t === null) return setText(formatDuration(time));
    setTime(t);
    setText(formatDuration(t));
  };

  const copy = async () => {
    await navigator.clipboard.writeText(url).catch(() => {});
    toast("Link copied to clipboard");
  };

  if (embed && videoId) return <EmbedDialog videoId={videoId} start={start} onClose={onClose} />;

  const arrow = "absolute top-[15px] grid size-10 place-items-center rounded-full bg-menu shadow-[0_4px_4px_rgba(0,0,0,0.3),0_0_4px_rgba(0,0,0,0.2)]";

  return (
    <Modal label="Share" onClose={onClose} className="w-[470px]">
      <h2 className="px-6 pt-5 text-base leading-[22px]">Share</h2>
      <CloseButton onClick={onClose} />
      <div className="relative mt-[9px]">
        <div ref={row} onScroll={measure} className="no-scrollbar flex gap-2 overflow-x-auto px-6">
          {playlist?.invite && (
            <button
              className="flex min-h-[93px] w-[70px] shrink-0 flex-col items-center rounded-[3px] pt-[5px]"
              onClick={() => {
                onClose();
                playlist.invite?.();
              }}
            >
              <span className="grid size-[60px] place-items-center rounded-full bg-chip">
                <PlaylistIcon name="personAdd" className="size-7" />
              </span>
              <span className="mt-2 w-[68px] text-center text-xs leading-[18px]">Invite collaborators</span>
            </button>
          )}
          {embeddable && (
            <button className="flex h-[93px] w-[70px] shrink-0 flex-col items-center rounded-[3px] pt-[5px]" onClick={() => setEmbed(true)}>
              <span className="block size-[60px] [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: SHARE_ICONS.Embed }} />
              <span className="mt-2 w-[68px] truncate text-center text-xs leading-[18px]">Embed</span>
            </button>
          )}
          {TARGETS.map((t) => (
            <button
              key={t.name}
              className="flex h-[93px] w-[70px] shrink-0 flex-col items-center rounded-[3px] pt-[5px]"
              onClick={() => open(t.href(url, info, thumb))}
            >
              <span className="block size-[60px] [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: SHARE_ICONS[t.name] }} />
              <span className="mt-2 w-[68px] truncate text-center text-xs leading-[18px]">{t.name}</span>
            </button>
          ))}
        </div>
        {edges.left && (
          <button aria-label="Previous" className={`${arrow} left-2.5`} onClick={() => page(-1)}>
            <ChevronLeftIcon className="size-6" />
          </button>
        )}
        {edges.right && (
          <button aria-label="Next" className={`${arrow} right-2.5`} onClick={() => page(1)}>
            <ChevronRightIcon className="size-6" />
          </button>
        )}
      </div>
      <div className={`mx-6 mt-[27px] flex items-center rounded-xl border border-black/20 py-2 pr-2 pl-4 dark:border-white/20 ${start === undefined ? "mb-6" : ""}`}>
        <input ref={input} readOnly value={url} aria-label="Share link" className="min-w-0 flex-1 bg-transparent text-sm outline-none" onFocus={(e) => e.currentTarget.select()} />
        <button className="ml-2 h-10 shrink-0 rounded-full border border-black/20 px-[15px] text-sm font-medium hover:bg-hover active:bg-press dark:border-white/20" onClick={copy}>
          Copy
        </button>
      </div>
      {start !== undefined && (
        <>
          <div className="mx-6 mt-6 h-px bg-divider" />
          <div className="flex items-center px-6 pt-6 pb-[39px] text-sm">
            <label className="flex cursor-pointer items-center">
              <input type="checkbox" checked={startAt} onChange={(e) => setStartAt(e.target.checked)} className="peer sr-only" />
              <span className="grid size-5 place-items-center rounded-[2px] border-2 border-text peer-checked:border-blue peer-checked:bg-blue peer-focus-visible:ring-2 peer-focus-visible:ring-blue/40">
                {startAt && (
                  <svg viewBox="0 0 24 24" className="size-4 fill-bg" aria-hidden>
                    <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z" />
                  </svg>
                )}
              </span>
              <span className="ml-4 text-muted">Start at</span>
            </label>
            <input
              value={text}
              disabled={!startAt}
              aria-label="Start at"
              onChange={(e) => setText(e.target.value)}
              onBlur={commitTime}
              onKeyDown={(e) => e.key === "Enter" && commitTime()}
              className="ml-2 w-[50px] border-b border-text bg-transparent outline-none disabled:border-transparent disabled:text-muted"
            />
          </div>
        </>
      )}
    </Modal>
  );
}
