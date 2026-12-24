"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { checkHandle, updateChannel } from "@/lib/actions/channel";
import { useOrigin } from "@/components/useOrigin";
import CustomizeTabs from "./CustomizeTabs";
import { Box } from "./DetailsForm";
import { Toggle } from "./live/EncoderSettings";

type Profile = {
  name: string;
  handle: string;
  description: string;
  links: { title: string; url: string }[];
  email: string;
  avatar: string | null;
  banner: string | null;
  watermark: string | null;
  watermarkMode: "end" | "custom" | "entire";
  watermarkStart: number;
  showCollabs: boolean;
};
type ImageKind = "avatar" | "banner" | "watermark";

function ImageRow({
  title,
  help,
  spec,
  preview,
  round,
  onPick,
  onRemove,
  children,
}: {
  title: string;
  help: string;
  spec: string;
  preview: React.ReactNode;
  round?: boolean;
  onPick: (f: File) => void;
  onRemove: () => void;
  children?: React.ReactNode;
}) {
  return (
    <section className="border-b border-studio-border py-6">
      <h3 className="text-[15px] font-medium">{title}</h3>
      <p className="mt-1 text-[13px] text-muted">{help}</p>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        <div className={`flex h-[112px] w-[200px] shrink-0 items-center justify-center overflow-hidden bg-studio-bg ${round ? "rounded-sm" : "rounded-sm"}`}>{preview}</div>
        <div>
          <p className="max-w-[400px] text-[13px] text-muted">{spec}</p>
          <div className="mt-3 flex gap-2">
            <label className="flex h-9 cursor-pointer items-center rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
              Change
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onPick(f);
                  e.target.value = "";
                }}
              />
            </label>
            <button type="button" onClick={onRemove} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
              Remove
            </button>
          </div>
        </div>
      </div>
      {children}
    </section>
  );
}

export default function CustomizeProfile({ initial }: { initial: Profile }) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [files, setFiles] = useState<Partial<Record<ImageKind, File>>>({});
  const [removed, setRemoved] = useState<Partial<Record<ImageKind, boolean>>>({});
  const [handleError, setHandleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const origin = useOrigin();
  const dirty = JSON.stringify(p) !== JSON.stringify(initial) || Object.values(files).some(Boolean) || Object.values(removed).some(Boolean);

  const preview = (kind: ImageKind) => (files[kind] ? URL.createObjectURL(files[kind]) : removed[kind] ? null : initial[kind]);

  const publish = async () => {
    setSaving(true);
    const form = new FormData();
    form.set("name", p.name);
    form.set("handle", p.handle);
    form.set("description", p.description);
    form.set("email", p.email);
    form.set("links", JSON.stringify(p.links));
    form.set("watermark_mode", p.watermarkMode);
    form.set("watermark_start", String(p.watermarkStart));
    form.set("show_collabs", p.showCollabs ? "1" : "0");
    for (const kind of ["avatar", "banner", "watermark"] as const) {
      if (files[kind]) form.set(kind, files[kind]);
      if (removed[kind]) form.set(`remove_${kind}`, "1");
    }
    const result = await updateChannel(form);
    setSaving(false);
    if ("error" in result) return toast(result.error);
    toast("Changes published");
    setFiles({});
    setRemoved({});
    router.refresh();
  };

  const banner = preview("banner");
  const avatar = preview("avatar");
  const watermark = preview("watermark");

  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[25px] font-medium">Channel customization</h1>
        <div className="flex gap-2">
          <Link href={`/@${initial.handle}`} className="flex h-9 items-center rounded-sm px-4 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
            View channel
          </Link>
          <button
            disabled={!dirty}
            onClick={() => {
              setP(initial);
              setFiles({});
              setRemoved({});
            }}
            className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover disabled:text-muted disabled:hover:bg-transparent"
          >
            Cancel
          </button>
          <button disabled={!dirty || saving || Boolean(handleError)} onClick={publish} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted">
            Publish
          </button>
        </div>
      </div>
      <CustomizeTabs active="profile" />
      <div className="max-w-[900px]">
        <ImageRow
          title="Banner image"
          help="This image will appear across the top of your channel"
          spec="For the best results on all devices, use an image that's at least 2048 x 1152 pixels and 6 MB or less."
          // eslint-disable-next-line @next/next/no-img-element
          preview={banner ? <img src={banner} alt="" className="size-full object-cover" /> : <Icon name="customize" size={40} className="text-muted" />}
          onPick={(f) => setFiles({ ...files, banner: f })}
          onRemove={() => {
            setFiles({ ...files, banner: undefined });
            setRemoved({ ...removed, banner: true });
          }}
        />
        <ImageRow
          title="Picture"
          help="Your profile picture will appear where your channel is presented on YouTube, like next to your videos and comments"
          spec="It's recommended to use a picture that's at least 98 x 98 pixels and 4 MB or less. Use a PNG or GIF (no animations) file."
          round
          preview={<Avatar src={avatar} name={p.name} size={100} />}
          onPick={(f) => setFiles({ ...files, avatar: f })}
          onRemove={() => {
            setFiles({ ...files, avatar: undefined });
            setRemoved({ ...removed, avatar: true });
          }}
        />
        <ImageRow
          title="Video watermark"
          help="The watermark will appear on your videos in the right-hand corner of the video player"
          spec="An image that's 150 x 150 pixels is recommended. Use a PNG, GIF (no animations), BMP or JPEG file that's 1 MB or less."
          // eslint-disable-next-line @next/next/no-img-element
          preview={watermark ? <img src={watermark} alt="" className="max-h-[96px] max-w-[96px] object-contain" /> : <Icon name="image" size={40} className="text-muted" />}
          onPick={(f) => {
            setFiles({ ...files, watermark: f });
            setRemoved({ ...removed, watermark: false });
          }}
          onRemove={() => {
            setFiles({ ...files, watermark: undefined });
            setRemoved({ ...removed, watermark: true });
          }}
        >
          {watermark && (
            <div className="mt-4">
              <p className="text-[13px] font-medium">Display time</p>
              {(
                [
                  ["end", "End of video", "Appears for the last 15 seconds"],
                  ["custom", "Custom start time", "Appears from the time you pick"],
                  ["entire", "Entire video", "Appears for the whole video"],
                ] as const
              ).map(([mode, label, help]) => (
                <label key={mode} className="mt-2 flex cursor-pointer items-start gap-3">
                  <input type="radio" checked={p.watermarkMode === mode} onChange={() => setP({ ...p, watermarkMode: mode })} className="mt-1 size-4 accent-[#065fd4]" />
                  <span>
                    <span className="block text-[15px]">{label}</span>
                    <span className="block text-[13px] text-muted">{help}</span>
                  </span>
                </label>
              ))}
              {p.watermarkMode === "custom" && (
                <label className="mt-3 ml-7 flex w-40 flex-col rounded border border-studio-border px-3 py-2 focus-within:border-blue">
                  <span className="text-xs text-muted">Start time (seconds)</span>
                  <input type="number" min={0} value={p.watermarkStart} onChange={(e) => setP({ ...p, watermarkStart: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className="mt-1 bg-transparent text-[15px] outline-none" />
                </label>
              )}
            </div>
          )}
        </ImageRow>
        <section className="space-y-6 py-6">
          <div>
            <h3 className="text-[15px] font-medium">Name</h3>
            <p className="mt-1 mb-3 text-[13px] text-muted">Choose a channel name that represents you and your content. Changes made to your name and picture are visible only on YouTube and not other Google services.</p>
            <Box label="Name">
              <input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value.slice(0, 50) })} className="mt-1 w-full bg-transparent text-[15px] outline-none" />
            </Box>
          </div>
          <div>
            <h3 className="text-[15px] font-medium">Handle</h3>
            <p className="mt-1 mb-3 text-[13px] text-muted">Choose your unique handle by adding letters and numbers. You can change your handle back within 14 days.</p>
            <Box label="Handle" error={handleError}>
              <span className="mt-1 flex text-[15px]">
                <span className="text-muted">@</span>
                <input
                  value={p.handle}
                  onChange={async (e) => {
                    const handle = e.target.value.replace(/^@/, "").replace(/\s/g, "");
                    setP({ ...p, handle });
                    setHandleError(handle.toLowerCase() === initial.handle.toLowerCase() ? null : await checkHandle(handle));
                  }}
                  className="flex-1 bg-transparent outline-none"
                />
              </span>
            </Box>
            {handleError && <p className="mt-1 text-xs text-[#cc0000]">{handleError}</p>}
            <p className="mt-2 text-[13px] text-muted">
              {origin}/@{p.handle}
            </p>
          </div>
          <div>
            <h3 className="text-[15px] font-medium">Description</h3>
            <Box label="Description" count={p.description.length} max={1000}>
              <textarea value={p.description} onChange={(e) => setP({ ...p, description: e.target.value.slice(0, 1000) })} rows={5} placeholder="Tell viewers about your channel. Your description will appear in the About section of your channel and search results, among other places." className="mt-1 w-full resize-y bg-transparent text-[15px] outline-none" />
            </Box>
          </div>
          <div>
            <h3 className="text-[15px] font-medium">Links</h3>
            <p className="mt-1 mb-3 text-[13px] text-muted">Share external links with your viewers. They&apos;ll be visible on your channel profile and about page.</p>
            {p.links.map((l, i) => (
              <div key={i} className="mb-3 flex flex-wrap items-center gap-3">
                <div className="flex-1">
                  <Box label="Link title (required)">
                    <input value={l.title} onChange={(e) => setP({ ...p, links: p.links.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} className="mt-1 w-full bg-transparent text-[15px] outline-none" />
                  </Box>
                </div>
                <div className="flex-1">
                  <Box label="URL (required)">
                    <input value={l.url} onChange={(e) => setP({ ...p, links: p.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} className="mt-1 w-full bg-transparent text-[15px] outline-none" />
                  </Box>
                </div>
                <button aria-label="Delete link" onClick={() => setP({ ...p, links: p.links.filter((_, j) => j !== i) })} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="trash" />
                </button>
              </div>
            ))}
            <button onClick={() => setP({ ...p, links: [...p.links, { title: "", url: "https://" }] })} className="flex h-9 items-center gap-1 rounded-sm px-2 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
              <Icon name="add" />
              Add link
            </button>
          </div>
          <div>
            <h3 className="mb-1 text-[15px] font-medium">Collaborations</h3>
            <Toggle label="Show collaborations you've joined in your Videos, Shorts, and Live tabs" on={p.showCollabs} onChange={(showCollabs) => setP({ ...p, showCollabs })} />
          </div>
          <div>
            <h3 className="text-[15px] font-medium">Contact info</h3>
            <p className="mt-1 mb-3 text-[13px] text-muted">Let people know how to contact you with business inquiries.</p>
            <Box label="Email">
              <input value={p.email} onChange={(e) => setP({ ...p, email: e.target.value })} placeholder="Email address" className="mt-1 w-full bg-transparent text-[15px] outline-none" />
            </Box>
          </div>
        </section>
      </div>
    </div>
  );
}
