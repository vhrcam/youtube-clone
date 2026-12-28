"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import { Icon, type IconName } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import VideoPicker from "@/components/video/VideoPicker";
import { createPost } from "@/lib/actions/posts";
import type { PickerVideo } from "@/lib/picker";
import { fromZoned, localZone, toZoned, type ZonedTime } from "@/lib/zones";
import { PickedVideo } from "./PostAttachment";
import SchedulePicker from "./SchedulePicker";

type Picture = { file: File; url: string };
type Option = { key: number; text: string; picture: Picture | null };
type Kind = "image" | "imagePoll" | "poll" | "quiz" | "video";

const KINDS: [Kind, string, IconName][] = [
  ["image", "Image", "image"],
  ["imagePoll", "Image poll", "images"],
  ["poll", "Text poll", "poll"],
  ["quiz", "Quiz", "help"],
  ["video", "Video", "yourVideos"],
];
const MAX_IMAGES = 10;
const MAX_OPTIONS = 4;
const MAX_SIZE = 16 * 1024 * 1024;

let keys = 0;
const blank = (): Option => ({ key: ++keys, text: "", picture: null });

async function upload({ file }: Picture) {
  const res = await fetch("/api/posts/image", { method: "POST", headers: { "Content-Type": file.type }, body: file });
  const result = (await res.json()) as { id?: string; error?: string };
  if (!result.id) throw new Error(result.error);
  return result.id;
}

function PictureInput({ multiple, onPick, className, label, children }: { multiple?: boolean; onPick: (files: File[]) => void; className: string; label: string; children: ReactNode }) {
  return (
    <label aria-label={label} title={label} className={`cursor-pointer focus-within:outline-2 focus-within:outline-blue ${className}`}>
      {children}
      <input
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          onPick([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export default function PostComposer({
  channel,
  members = false,
  communityId,
  onClose,
}: {
  channel: { name: string; avatar: string | null; handle: string };
  members?: boolean;
  communityId?: string;
  onClose?: () => void;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [membersOnly, setMembersOnly] = useState(false);
  const [kind, setKind] = useState<Kind | null>(null);
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [answer, setAnswer] = useState<number | null>(null);
  const [explanation, setExplanation] = useState("");
  const [video, setVideo] = useState<PickerVideo | null>(null);
  const [picking, setPicking] = useState(false);
  const [when, setWhen] = useState<ZonedTime | null>(null);
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);

  const quiz = kind === "quiz";
  const asks = quiz || kind === "poll" || kind === "imagePoll";
  const pictured = kind === "imagePoll" || (quiz && options.some((o) => o.picture));
  const longest = quiz ? (pictured ? 30 : 80) : pictured ? 36 : 65;
  const complete = options.filter((o) => (pictured ? o.picture && (o.text.trim() || !quiz) : o.text.trim()));
  const ready = asks ? text.trim() && complete.length > 1 && complete.length === options.length && (!quiz || answer !== null) : text.trim() || pictures.length || video;

  const clear = () => {
    for (const p of [...pictures, ...options.map((o) => o.picture)]) if (p) URL.revokeObjectURL(p.url);
    setKind(null);
    setPictures([]);
    setOptions([]);
    setAnswer(null);
    setExplanation("");
    setVideo(null);
    setError(null);
  };

  const reset = () => {
    clear();
    setText("");
    setWhen(null);
    onClose?.();
  };

  const read = (files: File[]) => {
    const fits = files.filter((f) => f.size <= MAX_SIZE);
    setError(fits.length < files.length ? "Images can be up to 16 MB" : null);
    return fits.map((file) => ({ file, url: URL.createObjectURL(file) }));
  };

  const addPictures = (files: File[]) => {
    const added = read(files.slice(0, MAX_IMAGES - pictures.length));
    if (files.length > MAX_IMAGES - pictures.length) setError(`You can add up to ${MAX_IMAGES} images`);
    if (added.length) setKind("image");
    setPictures([...pictures, ...added]);
  };

  const change = (key: number, next: Partial<Option>) => setOptions(options.map((o) => (o.key === key ? { ...o, ...next } : o)));

  const open = (next: Kind) => {
    if (next === "video") return setPicking(true);
    clear();
    setKind(next);
    setOptions([blank(), blank()]);
  };

  const send = () =>
    start(async () => {
      let held = false;
      setError(null);
      const scheduledAt = when && fromZoned(when);
      if (when && !scheduledAt) return setError("Choose a date and time");
      try {
        const [images, optionImages] = await Promise.all([Promise.all(pictures.map(upload)), Promise.all(options.map((o) => (o.picture ? upload(o.picture) : null)))]);
        const result = await createPost({
          text,
          images,
          videoId: video?.id,
          membersOnly,
          scheduledAt,
          communityId,
          ...(asks && { poll: { options: options.map((o, i) => ({ text: o.text, image: optionImages[i] })), answer: quiz ? options.findIndex((o) => o.key === answer) : null, explanation } }),
        });
        if ("error" in result) return setError(result.error);
        held = result.held;
      } catch (e) {
        return setError((e instanceof Error && e.message) || "Something went wrong. Try again.");
      }
      reset();
      if (when) toast("Post scheduled", { action: { label: "View", onClick: () => router.push(`/@${channel.handle}/posts?view=Scheduled`) } });
      else toast(held ? "Your post will show up once it's approved" : "Post published");
      router.refresh();
    });

  return (
    <div className="rounded-xl border border-outline p-4">
      <div className="flex items-center gap-4">
        <Avatar src={channel.avatar} name={channel.name} size={40} />
        <div>
          <p translate="no" className="text-sm font-medium">{channel.name}</p>
          {!communityId && (
            <label className="flex items-center gap-1 text-xs text-muted">
              Visibility:
              {members ? (
                <select value={membersOnly ? "members" : "public"} onChange={(e) => setMembersOnly(e.target.value === "members")} className="bg-transparent font-medium text-text outline-none">
                  <option value="public" className="bg-menu">
                    Public
                  </option>
                  <option value="members" className="bg-menu">
                    Members only
                  </option>
                </select>
              ) : (
                " Public"
              )}
            </label>
          )}
        </div>
      </div>
      <textarea
        autoFocus={Boolean(onClose)}
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 5000))}
        rows={Math.min(10, Math.max(2, text.split("\n").length))}
        aria-label="Post text"
        placeholder={asks ? "Ask your community…" : "What's on your mind?"}
        className="mt-3 w-full resize-none bg-transparent text-base leading-[22px] outline-none placeholder:text-muted"
      />
      {kind === "image" && (
        <div className="mt-2 flex flex-wrap gap-2">
          {pictures.map((p, i) => (
            <div key={p.url} className="relative size-[120px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="size-full rounded-lg object-cover" />
              <button
                aria-label={`Remove image ${i + 1}`}
                onClick={() => {
                  URL.revokeObjectURL(p.url);
                  setPictures(pictures.filter((x) => x !== p));
                  if (pictures.length === 1) setKind(null);
                }}
                className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-black/70 text-white"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          ))}
          {pictures.length < MAX_IMAGES && (
            <PictureInput multiple label="Add images" onPick={addPictures} className="grid size-[120px] place-items-center rounded-lg border border-dashed border-outline text-muted hover:bg-hover">
              <span className="flex flex-col items-center gap-1 text-xs">
                <Icon name="add" />
                {pictures.length}/{MAX_IMAGES}
              </span>
            </PictureInput>
          )}
        </div>
      )}
      {asks && (
        <div className="mt-2 max-w-[560px] space-y-2">
          {options.map((o, i) => (
            <div key={o.key} className="flex items-center gap-2">
              {quiz && <input type="radio" checked={answer === o.key} onChange={() => setAnswer(o.key)} aria-label={`Answer ${i + 1} is correct`} title="Correct answer" className="size-5 shrink-0 accent-[#2ba640]" />}
              {(quiz || kind === "imagePoll") && (
                <PictureInput
                  label={o.picture ? "Change image" : "Add image"}
                  onPick={(files) => {
                    const [picture] = read(files.slice(0, 1));
                    if (!picture) return;
                    if (o.picture) URL.revokeObjectURL(o.picture.url);
                    change(o.key, { picture });
                  }}
                  className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-dashed border-outline text-muted hover:bg-hover ${pictured ? "size-16" : "size-10"}`}
                >
                  {o.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.picture.url} alt="" className="size-full object-cover" />
                  ) : (
                    <Icon name="image" size={20} />
                  )}
                </PictureInput>
              )}
              <div className="relative min-w-0 flex-1">
                <input
                  value={o.text}
                  maxLength={longest}
                  onChange={(e) => change(o.key, { text: e.target.value })}
                  aria-label={`${quiz ? "Answer" : "Option"} ${i + 1}`}
                  placeholder={quiz ? "Add answer" : kind === "imagePoll" ? "Add caption" : "Add option"}
                  className="h-10 w-full rounded-lg border border-outline bg-transparent pr-14 pl-3 text-sm outline-none focus:border-text"
                />
                <span className={`pointer-events-none absolute top-3 right-3 text-xs leading-4 ${o.text.length > longest ? "text-[#cc0000]" : "text-muted"}`}>
                  {o.text.length}/{longest}
                </span>
              </div>
              {options.length > 2 && (
                <button
                  aria-label={`Remove ${quiz ? "answer" : "option"} ${i + 1}`}
                  onClick={() => {
                    setOptions(options.filter((x) => x.key !== o.key));
                    if (answer === o.key) setAnswer(null);
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-hover"
                >
                  <Icon name="close" size={18} />
                </button>
              )}
            </div>
          ))}
          {quiz && (
            <textarea
              value={explanation}
              maxLength={500}
              onChange={(e) => setExplanation(e.target.value)}
              rows={2}
              aria-label="Explanation"
              placeholder="Explain why the answer is correct (optional)"
              className="w-full resize-none rounded-lg border border-outline bg-transparent p-3 text-sm outline-none focus:border-text"
            />
          )}
          <div className="flex gap-2">
            {options.length < MAX_OPTIONS && (
              <button onClick={() => setOptions([...options, blank()])} className="h-9 rounded-full px-3 text-sm font-medium text-blue hover:bg-blue-hover">
                {quiz ? "Add another answer" : "Add another option"}
              </button>
            )}
            <button onClick={clear} className="h-9 rounded-full px-3 text-sm font-medium hover:bg-hover">
              {quiz ? "Remove quiz" : "Remove poll"}
            </button>
          </div>
        </div>
      )}
      {video && (
        <div className="mt-2 max-w-[512px]">
          <PickedVideo video={video} onRemove={clear} />
        </div>
      )}
      {when && (
        <div className="mt-4 flex items-start gap-2">
          <SchedulePicker value={when} onChange={setWhen} />
          <button aria-label="Don't schedule" title="Don't schedule" onClick={() => setWhen(null)} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-hover">
            <Icon name="close" size={20} />
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-[#cc0000]">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-y-2 border-t border-divider pt-3">
        {KINDS.filter(([key]) => !communityId || key === "image" || key === "poll").map(([key, label, icon]) => {
          const inside = (
            <>
              <Icon name={icon} size={20} />
              <span className="hidden sm:inline">{label}</span>
            </>
          );
          const look = "flex h-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium";
          if (kind && kind !== key)
            return (
              <span key={key} aria-hidden className={`${look} text-muted opacity-50`}>
                {inside}
              </span>
            );
          return key === "image" ? (
            <PictureInput key={key} multiple label={label} onPick={addPictures} className={`${look} hover:bg-hover`}>
              {inside}
            </PictureInput>
          ) : (
            <button key={key} aria-label={label} title={label} aria-pressed={kind === key} onClick={() => kind !== key && open(key)} className={`${look} hover:bg-hover`}>
              {inside}
            </button>
          );
        })}
        <div className="ml-auto flex gap-2">
          {(onClose || text || kind || when) && (
            <button onClick={reset} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
              Cancel
            </button>
          )}
          <div ref={menuRef} className="relative flex">
            <button disabled={!ready || pending} onClick={send} className={`h-9 bg-blue px-4 text-sm font-medium text-bg disabled:bg-chip disabled:text-muted ${communityId ? "rounded-full" : "rounded-l-full pr-3"}`}>
              {when ? "Schedule" : "Post"}
            </button>
            {!communityId && (
              <button
                aria-label="More posting options"
                aria-expanded={menu}
                disabled={!ready || pending}
                onClick={() => setMenu(!menu)}
                className="ml-px grid h-9 w-9 place-items-center rounded-r-full bg-blue pr-1 text-bg disabled:bg-chip disabled:text-muted"
              >
                <Icon name="chevronDown" size={20} />
              </button>
            )}
            {menu && (
              <MenuPanel className="top-11 right-0 w-max min-w-[180px]">
                <MenuItem
                  icon={<Icon name={when ? "createPost" : "scheduled"} />}
                  onClick={() => {
                    closeMenu();
                    setWhen(when ? null : toZoned(Math.ceil(Date.now() / 3_600_000 + 24) * 3_600_000, localZone()));
                  }}
                >
                  {when ? "Post now" : "Schedule post"}
                </MenuItem>
              </MenuPanel>
            )}
          </div>
        </div>
      </div>
      {picking && (
        <VideoPicker
          single
          title="Add video"
          searchHint="Search for a video to share"
          onClose={() => setPicking(false)}
          onPick={([picked]) => {
            clear();
            setKind("video");
            setVideo(picked);
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}
