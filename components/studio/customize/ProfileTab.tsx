"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { fit } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { useOrigin } from "@/components/useOrigin";
import { checkHandle } from "@/lib/actions/channel";
import type { BannerClip } from "@/lib/bannerTypes";
import { MAX_PRONOUNS, PRONOUNS } from "@/lib/pronouns";
import type { ChannelText } from "@/lib/translations";
import { Box, Radio } from "../DetailsForm";
import ChannelTranslations from "../languages/ChannelTranslations";
import Switch from "../Switch";
import { chip, input, secondary } from "../styles";
import BannerPreview from "./BannerPreview";
import BannerVideoPick, { type BannerChoice } from "./BannerVideoPick";
import type { Shape } from "./CropDialog";
import ImagePick, { type Picked } from "./ImagePick";
import { moved, useReorder } from "./useReorder";

type ImageKind = "banner" | "avatar" | "watermark";
export type Images = Partial<Record<ImageKind, Picked | null>>;
export type Profile = {
  id: string;
  name: string;
  verified: boolean;
  handle: string;
  pronouns: string[];
  pronounsWho: "everyone" | "subscribers";
  description: string;
  language: string;
  translations: ChannelText[];
  links: { title: string; url: string }[];
  email: string;
  banner: string | null;
  bannerVideo: BannerClip | null;
  avatar: string | null;
  watermark: string | null;
  watermarkMode: "end" | "custom" | "entire";
  watermarkStart: number;
  showCollabs: boolean;
};

const BANNER: Shape = { title: "Customize banner art", ratio: 16 / 9, width: 2560, least: 2048, areas: true };
const PICTURE: Shape = { title: "Customize picture", ratio: 1, width: 800, least: 98 };
const field = "mt-1 w-full bg-transparent text-base outline-none";
const WATERMARK_TIMES = [
  ["end", "End of video"],
  ["custom", "Custom start time"],
  ["entire", "Entire video"],
] as const;

function Section({ title, text, className = "mt-6", children }: { title: string; text?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={className}>
      <h3 className="text-base leading-[22px] font-medium">{title}</h3>
      {text && <p className="mt-1 text-sm leading-5 text-muted">{text}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Pronouns({ value, who, onChange }: { value: string[]; who: Profile["pronounsWho"]; onChange: (patch: Partial<Profile>) => void }) {
  const [open, setOpen] = useState(value.length > 0);
  const [text, setText] = useState("");
  const matches = text ? PRONOUNS.filter((p) => p.startsWith(text) && !value.includes(p)).slice(0, 6) : [];
  const add = (pronoun: string) => {
    onChange({ pronouns: [...value, pronoun] });
    setText("");
  };
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={secondary}>
        <Icon name="add" />
        Add pronouns
      </button>
    );
  return (
    <>
      <div className="relative">
        <Box label="Pronouns" count={value.length} max={MAX_PRONOUNS}>
          <div className="mt-1 flex min-h-8 flex-wrap items-center gap-2">
            {value.map((p) => (
              <span key={p} className="flex h-8 items-center gap-1 rounded-lg bg-chip pr-1 pl-3 text-sm">
                {p}
                <button type="button" aria-label={`Remove ${p}`} onClick={() => onChange({ pronouns: value.filter((x) => x !== p) })} className="flex size-6 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="close" size={16} />
                </button>
              </span>
            ))}
            {value.length < MAX_PRONOUNS && (
              <input
                aria-label="Add a pronoun"
                autoFocus={!value.length}
                value={text}
                onChange={(e) => setText(e.target.value.trim().toLowerCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && matches[0]) add(matches[0]);
                  if (e.key === "Backspace" && !text) onChange({ pronouns: value.slice(0, -1) });
                }}
                className="min-w-24 flex-1 bg-transparent text-base outline-none"
              />
            )}
          </div>
        </Box>
        {matches.length > 0 && (
          <div ref={fit} className="absolute top-full left-0 z-10 mt-1 w-60 overflow-y-auto rounded-lg bg-menu py-2 shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]">
            {matches.map((p) => (
              <button key={p} type="button" onClick={() => add(p)} className="flex h-10 w-full items-center px-4 text-sm hover:bg-hover">
                {p}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-2">
        <Radio checked={who === "everyone"} onChange={() => onChange({ pronounsWho: "everyone" })} label="Visible to everyone" />
        <Radio checked={who === "subscribers"} onChange={() => onChange({ pronounsWho: "subscribers" })} label="Visible to only my subscribers" />
      </div>
    </>
  );
}

function Links({ value, onChange }: { value: Profile["links"]; onChange: (links: Profile["links"]) => void }) {
  const { list, dragging, handle } = useReorder<HTMLDivElement>((from, to) => onChange(moved(value, from, to)));
  const patch = (i: number, change: Partial<Profile["links"][number]>) => onChange(value.map((l, j) => (j === i ? { ...l, ...change } : l)));
  return (
    <>
      <div ref={list}>
        {value.map((l, i) => (
          <div key={i} className={`mb-3 flex items-center gap-3 ${dragging === i ? "opacity-60" : ""}`}>
            <button type="button" data-handle aria-label="Move link" {...handle(i)} className="flex size-6 shrink-0 cursor-grab touch-none items-center justify-center">
              <Icon name="drag" />
            </button>
            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
              <Box label="Link title (required)">
                <input value={l.title} maxLength={100} onChange={(e) => patch(i, { title: e.target.value })} className={field} />
              </Box>
              <Box label="URL (required)">
                <input value={l.url} placeholder="Enter a URL" onChange={(e) => patch(i, { url: e.target.value })} className={field} />
              </Box>
            </div>
            <button type="button" aria-label="Delete link" onClick={() => onChange(value.filter((_, j) => j !== i))} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="trash" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" disabled={value.length >= 14} onClick={() => onChange([...value, { title: "", url: "" }])} className={secondary}>
        <Icon name="add" />
        Add link
      </button>
    </>
  );
}

function WatermarkPreview({ src }: { src: string | null }) {
  return (
    <div className="relative aspect-video h-[118px] bg-[#0f0f0f]">
      <Icon name="playSmall" size={36} className="absolute inset-0 m-auto text-white/30" />
      <span className="absolute inset-x-2 bottom-2 h-0.5 bg-white/30" />
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute right-2 bottom-4 size-6 object-contain" />
      ) : (
        <span className="absolute right-2 bottom-4 size-6 border border-dashed border-white/50" />
      )}
    </div>
  );
}

export default function ProfileTab({
  value: p,
  saved,
  images,
  bannerVideos,
  handleError,
  onChange,
  onImage,
  onHandleError,
}: {
  value: Profile;
  saved: Profile;
  images: Images;
  bannerVideos: BannerChoice[];
  handleError: string | null;
  onChange: (patch: Partial<Profile>) => void;
  onImage: (kind: ImageKind, image: Picked | null) => void;
  onHandleError: (error: string | null) => void;
}) {
  const [naming, setNaming] = useState(false);
  const [bannerKind, setBannerKind] = useState<"image" | "video">(saved.bannerVideo ? "video" : "image");
  const origin = useOrigin();
  const url = `${origin}/channel/${p.id}`;
  const shown = (kind: ImageKind) => (kind in images ? (images[kind]?.url ?? null) : p[kind]);
  const [banner, avatar, watermark] = [shown("banner"), shown("avatar"), shown("watermark")];

  const kinds = (
    <div className="mt-3 mb-4 flex gap-2">
      {(["image", "video"] as const).map((kind) => (
        <button key={kind} type="button" aria-pressed={bannerKind === kind} onClick={() => setBannerKind(kind)} className={chip(bannerKind === kind)}>
          {kind === "image" ? "Image" : "Video"}
        </button>
      ))}
    </div>
  );

  useEffect(() => {
    if (p.handle.toLowerCase() === saved.handle.toLowerCase()) return;
    const timer = setTimeout(() => checkHandle(p.handle).then(onHandleError), 300);
    return () => clearTimeout(timer);
  }, [p.handle, saved.handle, onHandleError]);

  return (
    <>
      {bannerKind === "video" ? (
        <BannerVideoPick value={p.bannerVideo} videos={bannerVideos} head={kinds} onChange={(bannerVideo) => onChange({ bannerVideo })} />
      ) : (
        <ImagePick
          title="Banner"
          help="This image will appear across the top of your channel"
          head={kinds}
          spec="For the best results on all devices, use an image that's at least 2048 x 1152 pixels and 6MB or less."
          limit={6}
          least={[2048, 1152]}
          shape={BANNER}
          filled={banner != null}
          preview={<BannerPreview src={banner} />}
          onPick={(image) => onImage("banner", image)}
        />
      )}
      <ImagePick
        title="Picture"
        help="Your profile picture will appear where your channel is presented on YouTube, like next to your videos and comments"
        spec="It's recommended to use a picture that's at least 98 x 98 pixels and 4MB or less. Use a PNG or GIF (no animations) file. Make sure your picture follows the YouTube Community Guidelines."
        limit={15}
        least={[98, 98]}
        shape={PICTURE}
        filled={avatar != null}
        preview={<Avatar src={avatar} name={p.name} size={140} />}
        onPick={(image) => onImage("avatar", image)}
      />
      <Section title="Name" text={naming && "Choose a channel name that represents you and your content. Changes made to your name and picture are visible only on YouTube and not other Google services. You can change your name twice in 14 days."}>
        {naming ? (
          <>
            <Box label="Name (required)" count={p.name.length} max={50}>
              <input autoFocus value={p.name} maxLength={50} onChange={(e) => onChange({ name: e.target.value })} className={field} />
            </Box>
            {p.verified && p.name !== saved.name && <p className="mt-1 text-sm text-muted">Your channel will lose its verification badge if you change its name.</p>}
          </>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="min-w-0 truncate text-xl leading-7 font-bold">{p.name}</span>
            <button type="button" aria-label="Edit name" onClick={() => setNaming(true)} className="-my-2 flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="edit" />
            </button>
          </div>
        )}
      </Section>
      <Section
        title="Handle"
        className="mt-4"
        text="Your handle is a unique @name that helps people find your channel, different from your channel name. You can change your handle twice within a 14-day period. We hold your previous handle for 14 days in case you'd like to switch back."
      >
        <label className={`${input} flex h-[46px] items-center px-4 text-base ${handleError ? "border-[#cc0000] focus-within:border-[#cc0000] focus-within:ring-[#cc0000]" : ""}`}>
          <span className="text-muted">@</span>
          <input
            aria-label="Handle"
            value={p.handle}
            onChange={(e) => {
              onHandleError(null);
              onChange({ handle: e.target.value.replace(/^@|\s/g, "") });
            }}
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
        </label>
        {handleError && <p className="mt-1 text-sm text-[#cc0000]">{handleError}</p>}
        <p className="mt-1 text-sm leading-5 text-muted">
          {origin}/@{p.handle}
        </p>
      </Section>
      <Section title="Pronouns" text="Add your pronouns so that they're displayed on your channel page">
        <Pronouns value={p.pronouns} who={p.pronounsWho} onChange={onChange} />
      </Section>
      <Section title="Description">
        <Box label="Description" count={p.description.length} max={1000}>
          <textarea
            value={p.description}
            maxLength={1000}
            rows={5}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder="Tell viewers about your channel. Your description will appear in the About section of your channel and search results, among other places."
            className={`${field} resize-y`}
          />
        </Box>
        <ChannelTranslations name={p.name} description={p.description} language={p.language} translations={p.translations} onChange={onChange} />
      </Section>
      <Section title="Channel URL" text="This is the standard web address for your channel. It includes your unique channel ID, which is the numbers and letters at the end of the URL.">
        <div className={`${input} flex h-[46px] items-center gap-2 pr-1 pl-4 text-base`}>
          <span className="min-w-0 flex-1 truncate">{url}</span>
          <button
            type="button"
            aria-label="Copy channel URL"
            onClick={() => {
              void navigator.clipboard.writeText(url);
              toast("Link copied to clipboard");
            }}
            className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover"
          >
            <Icon name="copy" />
          </button>
        </div>
      </Section>
      <Section title="Links" text="Share external links with your viewers. They'll be visible on your channel profile and about page.">
        <Links value={p.links} onChange={(links) => onChange({ links })} />
      </Section>
      <Section title="Contact info" text="Let people know how to contact you with business inquiries. The email address you enter may appear in the About section of your channel and be visible to viewers.">
        <Box label="Email">
          <input type="email" value={p.email} onChange={(e) => onChange({ email: e.target.value })} placeholder="Email address" className={field} />
        </Box>
      </Section>
      <Section title="Collaborations">
        <div className="flex items-center justify-between gap-4 text-sm">
          Show collaborations you&apos;ve joined in your Videos, Shorts, and Live tabs
          <Switch label="Show collaborations" on={p.showCollabs} onChange={() => onChange({ showCollabs: !p.showCollabs })} />
        </div>
      </Section>
      <ImagePick
        title="Video watermark"
        help="The watermark will appear on your videos in the right-hand corner of the video player"
        spec="An image that's 150 x 150 pixels is recommended. Use a PNG, GIF (no animations), BMP, or JPEG file that's 1MB or less."
        limit={1}
        filled={watermark != null}
        preview={<WatermarkPreview src={watermark} />}
        onPick={(image) => onImage("watermark", image)}
      >
        {watermark && (
          <div className="mt-4">
            <h4 className="mb-1 text-sm font-medium">Display time</h4>
            {WATERMARK_TIMES.map(([mode, label]) => (
              <Radio key={mode} checked={p.watermarkMode === mode} onChange={() => onChange({ watermarkMode: mode })} label={label} />
            ))}
            {p.watermarkMode === "custom" && (
              <div className="mt-1 w-40">
                <Box label="Start time (seconds)">
                  <input type="number" min={0} value={p.watermarkStart} onChange={(e) => onChange({ watermarkStart: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} className={field} />
                </Box>
              </div>
            )}
          </div>
        )}
      </ImagePick>
    </>
  );
}
