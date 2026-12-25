"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { Details } from "@/lib/actions/studio";
import { CATEGORIES } from "@/lib/categories";
import type { AbTest } from "@/lib/abStudio";
import type { AbKind } from "@/lib/abTests";
import { useCan } from "./Access";
import { AbReport, AbSetup, isOpen, type OnTest } from "./AbTesting";
import CollaborationField from "./Collaboration";

export function Box({ label, count, max, error, action, children }: { label: string; count?: number; max?: number; error?: string | null; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className={`block rounded border px-3 pt-2 pb-2 focus-within:border-2 focus-within:px-[11px] ${error ? "border-[#cc0000]" : "border-studio-border focus-within:border-blue"}`}>
      <span className={`block text-xs ${error ? "text-[#cc0000]" : "text-muted"}`}>{label}</span>
      {children}
      {max != null && (
        <span className="mt-1 flex items-center text-xs text-muted">
          {action}
          <span className="ml-auto">{`${count ?? 0}/${max}`}</span>
        </span>
      )}
    </label>
  );
}

export function Radio({ checked, onChange, label, help }: { checked: boolean; onChange: () => void; label: string; help?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-4 py-2">
      <input type="radio" checked={checked} onChange={onChange} className="mt-0.5 size-5 shrink-0 accent-blue" />
      <span>
        <span className="block text-[15px]">{label}</span>
        {help && <span className="block text-[13px] text-muted">{help}</span>}
      </span>
    </label>
  );
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="mt-2 flex cursor-pointer items-start gap-3 text-[15px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-[18px] shrink-0 accent-blue" />
      {label}
    </label>
  );
}

export default function DetailsForm({
  videoId,
  value,
  onChange,
  thumbnails,
  customThumb,
  onUploadThumb,
  vertical,
  ab,
}: {
  videoId: string;
  value: Details;
  onChange: (d: Details) => void;
  thumbnails: { key: string; url: string }[];
  customThumb: string | null;
  onUploadThumb: (file: File) => void;
  vertical: boolean;
  ab: { test: AbTest | null; blocked: boolean; onTest: OnTest };
}) {
  const canEdit = useCan("edit");
  const [more, setMore] = useState(!canEdit);
  const [testing, setTesting] = useState<AbKind | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Details>(key: K, v: Details[K]) => onChange({ ...value, [key]: v });
  const all = [...(customThumb ? [{ key: "custom", url: customThumb }] : []), ...thumbnails];
  const canTest = !ab.blocked && !vertical && !value.madeForKids && !value.ageRestricted && !isOpen(ab.test);
  const onTest: OnTest = (test, applied) => {
    ab.onTest(test, applied);
    const used = applied && test?.used != null ? test.options[test.used] : null;
    if (used) onChange({ ...value, title: used.title ?? value.title, thumb: used.thumb ?? value.thumb });
  };
  const tile = `relative shrink-0 overflow-hidden rounded ${vertical ? "h-[120px] w-[68px]" : "h-[68px] w-[120px]"}`;
  return (
    <div className="space-y-6">
      <Box
        label="Title (required)"
        count={value.title.length}
        max={100}
        error={value.title.trim() ? null : "Your video needs a title"}
        action={
          canTest && (
            <button type="button" onClick={() => setTesting("title")} className="-mb-0.5 -ml-1.5 flex h-7 items-center gap-1.5 rounded-sm px-1.5 text-[13px] font-medium text-blue hover:bg-blue-hover">
              <Icon name="flask" size={18} />
              A/B Testing
            </button>
          )
        }
      >
        <textarea value={value.title} onChange={(e) => set("title", e.target.value.replace(/\n/g, "").slice(0, 100))} rows={2} placeholder="Add a title that describes your video" className="mt-1 w-full resize-none bg-transparent text-[15px] outline-none" />
      </Box>
      <Box label="Description" count={value.description.length} max={5000}>
        <textarea value={value.description} onChange={(e) => set("description", e.target.value.slice(0, 5000))} rows={6} placeholder="Tell viewers about your video" className="mt-1 w-full resize-y bg-transparent text-[15px] outline-none" />
      </Box>
      <section>
        <h3 className="text-[15px] font-medium">Thumbnail</h3>
        <p className="mt-1 text-[13px] text-muted">Set a thumbnail that stands out and draws viewers&apos; attention.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => file.current?.click()} className={`${tile} flex flex-col items-center justify-center gap-1 border border-dashed border-studio-border text-[11px] text-muted hover:bg-hover`}>
            <Icon name="cloudUpload" size={20} />
            Upload file
          </button>
          <input
            ref={file}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadThumb(f);
              e.target.value = "";
            }}
          />
          {canTest && (
            <button type="button" onClick={() => setTesting("thumbnail")} className={`${tile} flex flex-col items-center justify-center gap-1 border border-dashed border-studio-border text-[11px] text-muted hover:bg-hover`}>
              <Icon name="flask" size={20} />
              A/B Testing
            </button>
          )}
          {all.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => set("thumb", t.key)}
              aria-label={`Thumbnail ${t.key}`}
              className={`${tile} ${value.thumb === t.key ? "outline-2 outline-offset-1 outline-text" : "opacity-80 hover:opacity-100"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.url} alt="" className="size-full object-cover" />
            </button>
          ))}
          {!thumbnails.length &&
            [0, 1, 2].map((i) => (
              <div key={i} className={`${tile} bg-skeleton`} />
            ))}
        </div>
        {ab.test && (
          <div className="mt-4">
            <AbReport videoId={videoId} test={ab.test} onTest={onTest} />
          </div>
        )}
        {testing && (
          <AbSetup
            videoId={videoId}
            start={testing}
            title={value.title}
            thumb={all.find((t) => t.key === value.thumb) ?? null}
            thumbnails={all}
            onClose={() => setTesting(null)}
            onTest={onTest}
          />
        )}
      </section>
      <section>
        <h3 className="text-[15px] font-medium">Audience</h3>
        <p className="mt-1 text-[13px] font-medium">Is this video made for kids? (required)</p>
        <p className="mt-1 text-[13px] text-muted">Regardless of your location, you&apos;re legally required to comply with the Children&apos;s Online Privacy Protection Act (COPPA) and other laws.</p>
        <Radio checked={value.madeForKids} onChange={() => set("madeForKids", true)} label="Yes, it's made for kids" />
        <Radio checked={!value.madeForKids} onChange={() => set("madeForKids", false)} label="No, it's not made for kids" />
        <label className="mt-2 flex cursor-pointer items-center gap-3 text-[15px]">
          <input type="checkbox" checked={value.ageRestricted} onChange={(e) => set("ageRestricted", e.target.checked)} className="size-[18px] accent-blue" />
          Restrict my video to viewers over 18
        </label>
      </section>
      {canEdit && (
        <button type="button" onClick={() => setMore(!more)} className="h-9 rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover">
          {more ? "Show less" : "Show more"}
        </button>
      )}
      {more && (
        <div className="space-y-6">
          <section>
            <h3 className="text-[15px] font-medium">Paid promotion</h3>
            <p className="mt-1 text-[13px] text-muted">If you accepted anything of value from a third party to make your video, you must let us know.</p>
            <Check checked={Boolean(value.paidPromotion)} onChange={(v) => set("paidPromotion", v)} label="My video contains paid promotion like a product placement, sponsorship, or endorsement" />
          </section>
          <section>
            <h3 className="text-[15px] font-medium">Altered content</h3>
            <p className="mt-1 text-[13px] text-muted">
              Do any of the following describe your content? Makes a real person appear to say or do something they didn&apos;t say or do; alters footage of a real event or
              place; generates a realistic-looking scene that didn&apos;t actually occur.
            </p>
            <Radio checked={Boolean(value.altered)} onChange={() => set("altered", true)} label="Yes" />
            <Radio checked={!value.altered} onChange={() => set("altered", false)} label="No" />
          </section>
          <CollaborationField videoId={videoId} />
          <Box label="Tags">
            <input
              value={value.tags.join(", ")}
              onChange={(e) => set("tags", e.target.value.split(",").map((t) => t.trimStart()))}
              placeholder="Add tag, separated by commas"
              className="mt-1 w-full bg-transparent text-[15px] outline-none"
            />
          </Box>
          <Box label="Category">
            <select value={value.category} onChange={(e) => set("category", e.target.value)} className="mt-1 w-full bg-transparent text-[15px] outline-none">
              {CATEGORIES.map((c) => (
                <option key={c} value={c} className="bg-studio-card">
                  {c}
                </option>
              ))}
            </select>
          </Box>
          <section>
            <h3 className="text-[15px] font-medium">License</h3>
            <Radio checked={value.license === "youtube"} onChange={() => set("license", "youtube")} label="Standard YouTube License" />
            <Radio checked={value.license === "cc"} onChange={() => set("license", "cc")} label="Creative Commons - Attribution" />
            <Check checked={value.embeddable !== false} onChange={(v) => set("embeddable", v)} label="Allow embedding" />
            <Check checked={value.notifySubscribers !== false} onChange={(v) => set("notifySubscribers", v)} label="Publish to subscriptions feed and notify subscribers" />
          </section>
          <section>
            <h3 className="text-[15px] font-medium">Comments</h3>
            <Radio checked={value.comments === "on"} onChange={() => set("comments", "on")} label="On" />
            <Radio checked={value.comments === "hold_some"} onChange={() => set("comments", "hold_some")} label="Hold potentially inappropriate comments for review" />
            <Radio checked={value.comments === "hold_all"} onChange={() => set("comments", "hold_all")} label="Hold all comments for review" />
            <Radio checked={value.comments === "off"} onChange={() => set("comments", "off")} label="Off" />
            <div className="mt-3 max-w-[240px]">
              <Box label="Sort by">
                <select value={value.commentsSort ?? "top"} onChange={(e) => set("commentsSort", e.target.value as "top" | "newest")} className="mt-1 w-full bg-transparent text-[15px] outline-none">
                  <option value="top" className="bg-studio-card">
                    Top
                  </option>
                  <option value="newest" className="bg-studio-card">
                    Newest
                  </option>
                </select>
              </Box>
            </div>
            <Check checked={value.showLikes !== false} onChange={(v) => set("showLikes", v)} label="Show how many viewers like this video" />
          </section>
        </div>
      )}
    </div>
  );
}
