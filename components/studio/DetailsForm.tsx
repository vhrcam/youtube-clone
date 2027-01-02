"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import type { AbTest } from "@/lib/abStudio";
import type { Details } from "@/lib/actions/studio";
import { CATEGORIES } from "@/lib/categories";
import { LANGUAGES } from "@/lib/languages";
import { CERTIFICATES, type Remix, REMIXES } from "@/lib/videoOptions";
import { AbReport, AbSetup, isOpen, ManageTest, type OnTest, type Start } from "./AbTesting";
import ActionMenu from "./ActionMenu";
import { useCan } from "./Access";
import CollaborationField from "./Collaboration";
import CommentRules from "./CommentRules";
import Hint, { LearnMore } from "./Hint";
import PlaylistsField from "./PlaylistsField";
import Select from "./Select";
import { input, secondary } from "./styles";
import { useGate } from "./useGate";
import TagsInput from "./TagsInput";

export function Box({ label, hint, count, max, error, action, children }: { label: string; hint?: React.ReactNode; count?: number; max?: number; error?: string | null; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`group/box ${input} px-3 py-2 ${error ? "border-[#cc0000] focus-within:border-[#cc0000] focus-within:ring-[#cc0000]" : ""}`}>
      <div className={`flex items-center gap-1.5 text-xs ${error ? "text-[#cc0000]" : "text-muted"}`}>
        {label}
        {hint}
      </div>
      {children}
      {(action || max != null) && (
        <div className="mt-1 flex min-h-4 items-end justify-between text-xs text-muted">
          {action || <span />}
          {max != null && <span className="opacity-0 group-focus-within/box:opacity-100">{`${count ?? 0}/${max}`}</span>}
        </div>
      )}
    </div>
  );
}

export function Radio({ checked, onChange, label, help }: { checked: boolean; onChange: () => void; label: React.ReactNode; help?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-4 py-1.5">
      <input type="radio" checked={checked} onChange={onChange} className="size-5 shrink-0 accent-text" />
      <span className="text-sm">
        <span className="block">{label}</span>
        {help && <span className="block text-muted">{help}</span>}
      </span>
    </label>
  );
}

export function Check({ checked, onChange, label, help }: { checked: boolean; onChange: (v: boolean) => void; label: string; help?: string }) {
  return (
    <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-px size-[18px] shrink-0 accent-text" />
      <span>
        {label}
        {help && <span className="mt-0.5 block text-muted">{help}</span>}
      </span>
    </label>
  );
}

export function Field({ title, text, article, children }: { title: string; text?: React.ReactNode; article?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-base font-medium">{title}</h3>
      {text && (
        <p className="mt-1 text-sm text-muted">
          {text} {article && <LearnMore article={article} />}
        </p>
      )}
      <div className="mt-3">{children}</div>
    </section>
  );
}

const pairs = <T extends string>(options: Record<T, string>) => Object.entries(options) as [T, string][];
const area = "mt-1 block w-full bg-transparent text-base leading-[22px] outline-none";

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
  const canUpload = useGate("thumbnails");
  const canExperiment = useGate("tests");
  const [more, setMore] = useState(!canEdit);
  const [ages, setAges] = useState(value.ageRestricted);
  const [testing, setTesting] = useState<Start | null>(null);
  const [viewing, setViewing] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Details>(key: K, v: Details[K]) => onChange({ ...value, [key]: v });
  const all = [...(customThumb ? [{ key: "custom", url: customThumb }] : []), ...thumbnails];
  const dynamic = ab.test?.kind === "dynamic" && ab.test.used != null ? ab.test : null;
  const canTest = !ab.blocked && !vertical && !value.madeForKids && !value.ageRestricted && !isOpen(ab.test);
  const onTest: OnTest = (test, applied) => {
    ab.onTest(test, applied);
    const used = applied && test?.used != null ? test.options[test.used] : null;
    if (used) onChange({ ...value, title: used.title ?? value.title, thumb: used.thumb ?? value.thumb });
  };
  const tile = `relative shrink-0 overflow-hidden rounded-lg ${vertical ? "h-[120px] w-[68px]" : "h-[76px] w-[135px]"}`;
  const empty = `${tile} flex flex-col items-center justify-center gap-1 border border-dashed border-studio-border text-center text-xs hover:bg-hover`;
  return (
    <div className="space-y-6">
      <Box
        label="Title (required)"
        hint={
          <Hint about="titles" article="titles">
            A catchy title can help you hook viewers. When you create video titles, it&apos;s a good idea to include keywords your audience might use when looking for videos like yours.
          </Hint>
        }
        count={value.title.length}
        max={100}
        error={value.title.trim() ? null : "Your video needs a title"}
        action={
          canTest && (
            <button type="button" onClick={() => canExperiment() && setTesting("title")} className={`${secondary} mb-1`}>
              <Icon name="compare" size={20} />
              A/B Testing
            </button>
          )
        }
      >
        <textarea aria-label="Title" value={value.title} onChange={(e) => set("title", e.target.value.replace(/\n/g, "").slice(0, 100))} rows={2} placeholder="Add a title that describes your video (type @ to mention a channel)" className={`${area} resize-none`} />
      </Box>
      <Box
        label="Description"
        hint={
          <Hint about="descriptions" article="titles">
            Writing descriptions with keywords can help viewers find your videos more easily through search. You can give an overview of your video and place keywords at the beginning of the description.
          </Hint>
        }
        count={value.description.length}
        max={5000}
      >
        <textarea
          aria-label="Description"
          value={value.description}
          onChange={(e) => set("description", e.target.value.slice(0, 5000))}
          rows={6}
          placeholder="Tell viewers about your video (type @ to mention a channel)"
          className={`${area} field-sizing-content max-h-[440px] min-h-[132px] resize-none`}
        />
      </Box>
      <Field title="Thumbnail" text="Set a thumbnail that stands out and draws viewers' attention." article="thumbnails">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => canUpload() && file.current?.click()} className={empty}>
            <Icon name="images" />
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
            <button type="button" onClick={() => canExperiment() && setTesting("choose")} className={empty}>
              <Icon name="flask" />
              Experiments
            </button>
          )}
          {all.map((t) => {
            // eslint-disable-next-line @next/next/no-img-element
            const picture = <img src={t.url} alt="" className="size-full object-cover" />;
            const on = value.thumb === t.key;
            const look = `${tile} ${on ? "outline-2 outline-offset-1 outline-text" : "opacity-60 hover:opacity-100"}`;
            return on && dynamic ? (
              <ActionMenu
                key={t.key}
                label="Dynamic thumbnails"
                className={look}
                trigger={
                  <>
                    {picture}
                    <span className="absolute right-1 bottom-1 flex items-center rounded bg-black/80 p-0.5 text-white">
                      <Icon name="flask" size={16} />
                    </span>
                  </>
                }
              >
                <MenuItem icon={<Icon name="flask" />} onClick={() => setViewing(true)}>
                  View Experiment
                </MenuItem>
              </ActionMenu>
            ) : (
              <button key={t.key} type="button" onClick={() => set("thumb", t.key)} aria-label={`Thumbnail ${t.key}`} className={look}>
                {picture}
              </button>
            );
          })}
          {!thumbnails.length && [0, 1, 2].map((i) => <div key={i} className={`${tile} bg-skeleton`} />)}
        </div>
        {ab.test && ab.test.kind !== "dynamic" && (
          <div className="mt-4">
            <AbReport videoId={videoId} test={ab.test} onTest={onTest} />
          </div>
        )}
        {dynamic && viewing && <ManageTest videoId={videoId} test={dynamic} onClose={() => setViewing(false)} onTest={onTest} />}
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
      </Field>
      <PlaylistsField videoId={videoId} value={value.playlists} onChange={(playlists) => set("playlists", playlists)} />
      <section>
        <h3 className="text-base font-medium">Audience</h3>
        <p className="mt-3 text-sm font-medium">{value.madeForKids ? "This video is set to made for kids" : "This video is set to not made for kids"}</p>
        <p className="mt-1 text-sm text-muted">
          Regardless of your location, you&apos;re legally required to comply with the Children&apos;s Online Privacy Protection Act (COPPA) and/or other laws. You&apos;re required to tell us whether your videos are made for kids. <LearnMore article="kids" />
        </p>
        <div className="mt-3">
          <Radio checked={value.madeForKids} onChange={() => onChange({ ...value, madeForKids: true, ageRestricted: false })} label="Yes, it's made for kids" />
          <Radio checked={!value.madeForKids} onChange={() => set("madeForKids", false)} label="No, it's not made for kids" />
        </div>
        <button type="button" aria-expanded={ages} onClick={() => setAges(!ages)} className="mt-3 flex items-center gap-1 text-sm font-medium">
          <Icon name={ages ? "chevronUp" : "chevronDown"} size={20} />
          Age restriction (advanced)
        </button>
        {ages && (
          <div className="mt-3 pl-6">
            <p className="text-sm font-medium">Do you want to restrict your video to an adult audience?</p>
            <p className="mt-1 mb-2 text-sm text-muted">
              Age-restricted videos are not shown in certain areas of YouTube. These videos may have limited or no ads monetization. <LearnMore article="age" />
            </p>
            <Radio checked={value.ageRestricted} onChange={() => onChange({ ...value, ageRestricted: true, madeForKids: false })} label="Yes, restrict my video to viewers over 18" />
            <Radio checked={!value.ageRestricted} onChange={() => set("ageRestricted", false)} label="No, don't restrict my video to viewers over 18 only" />
          </div>
        )}
      </section>
      {canEdit && (
        <div>
          <button type="button" onClick={() => setMore(!more)} className={secondary}>
            {more ? "Show less" : "Show more"}
          </button>
          {!more && <p className="mt-2 text-xs text-muted">Paid promotion, tags, language, comments, and more</p>}
        </div>
      )}
      {more && (
        <div className="space-y-8">
          <Field title="Paid promotion" text="If you accepted anything of value from a third party to make your video, you must let us know. We'll show viewers a message that tells them your video contains paid promotion.">
            <Check checked={Boolean(value.paidPromotion)} onChange={(v) => set("paidPromotion", v)} label="My video contains paid promotion like a product placement, sponsorship, or endorsement" />
          </Field>
          <Field title="Altered content" text="Do any of the following describe your content?">
            <ul className="mb-3 list-disc space-y-1 pl-5 text-sm text-muted">
              <li>Makes a real person appear to say or do something they didn&apos;t say or do</li>
              <li>Alters footage of a real event or place</li>
              <li>Generates a realistic-looking scene that didn&apos;t actually occur</li>
            </ul>
            <p className="mb-2 text-sm text-muted">
              To follow our policies, you&apos;re required to tell us if your content is altered or synthetic and seems real. Selecting &quot;Yes&quot; adds a label to your content.
            </p>
            <Radio checked={Boolean(value.altered)} onChange={() => set("altered", true)} label="Yes" />
            <Radio checked={!value.altered} onChange={() => set("altered", false)} label="No" />
          </Field>
          <CollaborationField videoId={videoId} />
          <Field title="Tags" text="Tags can be useful if content in your video is commonly misspelled. Otherwise, tags play a minimal role in helping viewers find your video.">
            <TagsInput value={value.tags} onChange={(tags) => set("tags", tags)} />
          </Field>
          <Field title="Language and captions certification" text="Select your video's language and, if needed, a caption certification.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Video language" value={value.language ?? ""} options={[["", "Not set"], ...LANGUAGES]} onChange={(language) => set("language", language || null)} />
              <Select label="Caption certification" value={value.captionCert ?? ""} options={[["", "None"], ...pairs(CERTIFICATES)]} onChange={(cert) => set("captionCert", cert || null)} />
            </div>
          </Field>
          <Field title="Recording date and location" text="Add when and where your video was recorded. Viewers can search for videos by location.">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${input} block px-3 py-2`}>
                <span className="block text-xs text-muted">Recording date</span>
                <input type="date" value={value.recordedOn ?? ""} onChange={(e) => set("recordedOn", e.target.value || null)} className="w-full bg-transparent text-base outline-none" />
              </label>
              <label className={`${input} block px-3 py-2`}>
                <span className="block text-xs text-muted">Video location</span>
                <input value={value.location ?? ""} maxLength={100} onChange={(e) => set("location", e.target.value)} placeholder="None" className="w-full bg-transparent text-base outline-none placeholder:text-muted" />
              </label>
            </div>
          </Field>
          <Field title="License">
            <Select
              className="max-w-[340px]"
              label="License"
              value={value.license}
              options={[
                ["youtube", "Standard YouTube License"],
                ["cc", "Creative Commons - Attribution"],
              ]}
              onChange={(license) => set("license", license)}
            />
            <Check checked={value.embeddable !== false} onChange={(v) => set("embeddable", v)} label="Allow embedding" />
            <Check checked={value.notifySubscribers !== false} onChange={(v) => set("notifySubscribers", v)} label="Publish to subscriptions feed and notify subscribers" />
          </Field>
          <Field title="Shorts remixing" text="Let others create Shorts using content from this video.">
            {pairs(REMIXES).map(([key, label]) => (
              <Radio key={key} checked={(value.remix ?? "all") === key} onChange={() => set("remix", key as Remix)} label={label} />
            ))}
          </Field>
          <Field title="Category" text="Add your video to a category so viewers can find it more easily.">
            <Select className="max-w-[340px]" name="Category" value={value.category} options={CATEGORIES.map((c) => [c, c] as const)} onChange={(category) => set("category", category)} />
          </Field>
          <Field title="Comments and ratings" text="Choose if and how you want to show comments.">
            <CommentRules value={value} onChange={(patch) => onChange({ ...value, ...patch })} />
            <Check checked={value.showLikes !== false} onChange={(v) => set("showLikes", v)} label="Show how many viewers like this video" />
          </Field>
        </div>
      )}
    </div>
  );
}
