"use client";

import { useEffect, useState } from "react";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { loadSettings, saveSettings } from "@/lib/actions/studio";
import { CATEGORIES } from "@/lib/categories";
import { LANGUAGES } from "@/lib/languages";
import { regionsByName } from "@/lib/regions";
import type { ChannelSettings } from "@/lib/studio";
import { CERTIFICATES, type UploadDefaults } from "@/lib/videoOptions";
import { useCan } from "./Access";
import Agreements from "./Agreements";
import { ContentControls, UserManagement } from "./CommunitySettings";
import { Box, Check, Field, Radio } from "./DetailsForm";
import { type FeatureSpot, openStudioSettings } from "./events";
import FeatureEligibility from "./FeatureEligibility";
import Permissions from "./Permissions";
import Select from "./Select";
import { primary, secondary, tab as tabStyle } from "./styles";
import TagsInput from "./TagsInput";

const TABS = {
  General: [],
  Channel: ["Basic info", "Advanced settings", "Feature eligibility"],
  "Upload defaults": ["Basic info", "Advanced settings"],
  Permissions: [],
  "Community moderation": ["User management", "Content controls"],
  Agreements: [],
};
type Tab = keyof typeof TABS;

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR", "BRL", "MXN", "KRW", "GHS", "CHF", "SEK"];
const currencyName = new Intl.DisplayNames("en", { type: "currency" });
const AUDIENCES: [ChannelSettings["audience"], string][] = [
  ["yes", "Yes, set this channel as made for kids. I always upload content that's made for kids."],
  ["no", "No, set this channel as not made for kids. I never upload content that's made for kids."],
  [null, "I want to review this setting for every video."],
];
const field = "mt-1 w-full bg-transparent text-base outline-none";

function Basics({ s, set }: { s: ChannelSettings; set: (patch: Partial<ChannelSettings>) => void }) {
  return (
    <div className="space-y-6">
      <Field title="Country of residence" text="Choose the country where you're currently a resident.">
        <Select label="Country of residence" value={s.country ?? ""} empty="Select" options={regionsByName().map((r) => [r.name, r.name] as const)} onChange={(country) => set({ country })} />
      </Field>
      <Field title="Keywords" text="Add keywords to help viewers find your channel, separated by commas.">
        <Box label="Keywords" count={s.keywords.length} max={500}>
          <textarea value={s.keywords} onChange={(e) => set({ keywords: e.target.value.slice(0, 500) })} rows={3} placeholder="Enter keywords" className={`${field} block resize-none`} />
        </Box>
      </Field>
    </div>
  );
}

function Advanced({ s, set }: { s: ChannelSettings; set: (patch: Partial<ChannelSettings>) => void }) {
  return (
    <div className="space-y-8">
      <Field title="Audience" text="Do you want to set your channel as made for kids? This applies to your new uploads, and you can change it for each video." article="kids">
        {AUDIENCES.map(([value, label]) => (
          <Radio key={label} checked={s.audience === value} onChange={() => set({ audience: value })} label={label} />
        ))}
      </Field>
      <Field title="Automatic captions">
        <Check checked={s.maskCaptions} onChange={(maskCaptions) => set({ maskCaptions })} label="Don't show potentially inappropriate words" />
      </Field>
      <Field title="Advertisements">
        <Check checked={s.contextualAds} onChange={(contextualAds) => set({ contextualAds })} label="Disable interest-based ads" help="Ads on your videos won't be based on a viewer's interests. This may significantly reduce your channel's revenue." />
      </Field>
      <Field title="Clips">
        <Check checked={s.clips} onChange={(clips) => set({ clips })} label="Allow viewers to Clip my content" />
      </Field>
      <Field title="Hype">
        <Check checked={s.hype} onChange={(hype) => set({ hype })} label="Allow viewers to hype my videos" help="Viewers can hype your eligible videos in their first 7 days to help them reach the Hype leaderboard." />
      </Field>
      <Field title="Other settings">
        <a href="/remove_content" target="_blank" rel="noreferrer" className="inline-block text-sm font-medium text-blue hover:underline">
          Remove YouTube Content
        </a>
      </Field>
    </div>
  );
}

function DefaultBasics({ d, set }: { d: UploadDefaults; set: (patch: Partial<UploadDefaults>) => void }) {
  return (
    <div className="space-y-6">
      <Box label="Title" count={d.title.length} max={100}>
        <input value={d.title} onChange={(e) => set({ title: e.target.value.slice(0, 100) })} placeholder="Add a title that describes your video" className={field} />
      </Box>
      <Box label="Description" count={d.description.length} max={5000}>
        <textarea value={d.description} onChange={(e) => set({ description: e.target.value.slice(0, 5000) })} rows={5} placeholder="Tell viewers about your video" className={`${field} block resize-none`} />
      </Box>
      <Select
        label="Visibility"
        value={d.visibility}
        options={[
          ["private", "Private"],
          ["unlisted", "Unlisted"],
          ["public", "Public"],
        ]}
        onChange={(visibility) => set({ visibility })}
      />
      <TagsInput value={d.tags} onChange={(tags) => set({ tags })} />
    </div>
  );
}

function DefaultAdvanced({ d, set }: { d: UploadDefaults; set: (patch: Partial<UploadDefaults>) => void }) {
  return (
    <div className="space-y-8">
      <Field title="Language and captions certification" text="Select your video's language and, if needed, a caption certification.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Video language" value={d.language ?? ""} options={[["", "Not set"], ...LANGUAGES]} onChange={(language) => set({ language: language || null })} />
          <Select label="Caption certification" value={d.captionCert ?? ""} options={[["", "None"], ...Object.entries(CERTIFICATES)]} onChange={(cert) => set({ captionCert: cert || null })} />
        </div>
      </Field>
      <Field title="License">
        <Select
          label="License"
          value={d.license}
          options={[
            ["youtube", "Standard YouTube License"],
            ["cc", "Creative Commons - Attribution"],
          ]}
          onChange={(license) => set({ license })}
        />
      </Field>
      <Field title="Category" text="Add your video to a category so viewers can find it more easily.">
        <Select name="Category" value={d.category} options={CATEGORIES.map((c) => [c, c] as const)} onChange={(category) => set({ category })} />
      </Field>
      <Field title="Comments and ratings">
        <Select
          label="Sort by"
          value={d.commentsSort}
          options={[
            ["top", "Top"],
            ["newest", "Newest"],
          ]}
          onChange={(commentsSort) => set({ commentsSort })}
        />
        <Check checked={d.showLikes} onChange={(showLikes) => set({ showLikes })} label="Show how many viewers like this video" />
      </Field>
    </div>
  );
}

export default function SettingsDialog() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("General");
  const [part, setPart] = useState(0);
  const [settings, setSettings] = useState<ChannelSettings | null>(null);
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(false);
  const [spot, setSpot] = useState<FeatureSpot>();
  const canView = useCan("view");
  const canEdit = useCan("edit");
  const tabs = (Object.keys(TABS) as Tab[]).filter((t) => canView || t === "Permissions");

  useEffect(() => {
    const show = async (e: Event) => {
      const wanted = (e as CustomEvent<FeatureSpot | undefined>).detail;
      setSpot(wanted);
      setTab(wanted ? "Channel" : canView ? "General" : "Permissions");
      setPart(wanted ? 2 : 0);
      setOpen(true);
      setLoading(true);
      const s = await loadSettings();
      setSettings(s);
      setSaved(JSON.stringify(s));
      setLoading(false);
    };
    window.addEventListener("studio:settings", show);
    const url = new URL(location.href);
    const wanted = url.searchParams.get("settings");
    if (wanted) {
      url.searchParams.delete("settings");
      window.history.replaceState(null, "", url);
      openStudioSettings(wanted as FeatureSpot);
    }
    return () => window.removeEventListener("studio:settings", show);
  }, [canView]);

  useEscape(() => setOpen(false), open);

  if (!open) return null;
  const set = (patch: Partial<ChannelSettings>) => settings && setSettings({ ...settings, ...patch });
  const setDefaults = (patch: Partial<UploadDefaults>) => settings && set({ uploadDefaults: { ...settings.uploadDefaults, ...patch } });
  const dirty = settings != null && JSON.stringify(settings) !== saved;

  const page = () => {
    if (!settings) return <p className="text-sm text-muted">{loading ? "Loading…" : "Create a channel to change these settings."}</p>;
    if (tab === "General") {
      return (
        <Field title="Default units">
          <Select label="Currency" value={settings.currency} options={CURRENCIES.map((c) => [c, `${c} - ${currencyName.of(c)}`] as const)} onChange={(currency) => set({ currency })} />
        </Field>
      );
    }
    if (tab === "Channel") return [<Basics key={0} s={settings} set={set} />, <Advanced key={1} s={settings} set={set} />, <FeatureEligibility key={spot} first={spot} />][part];
    if (tab === "Upload defaults") return part ? <DefaultAdvanced d={settings.uploadDefaults} set={setDefaults} /> : <DefaultBasics d={settings.uploadDefaults} set={setDefaults} />;
    if (tab === "Community moderation") {
      const { community, uploadDefaults } = settings;
      return part ? (
        <ContentControls value={community} defaults={uploadDefaults} onChange={(patch) => set({ community: { ...community, ...patch } })} onDefaults={setDefaults} />
      ) : (
        <UserManagement value={community} onChange={(next) => set({ community: next })} />
      );
    }
    return <Agreements />;
  };

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div role="dialog" aria-label="Settings" className="flex h-[min(620px,100%)] w-[min(960px,100%)] flex-col overflow-hidden rounded-2xl bg-studio-card">
        <h2 className="flex h-16 shrink-0 items-center border-b border-studio-border px-6 text-xl font-medium">Settings</h2>
        <div className="flex min-h-0 flex-1 max-sm:flex-col">
          <nav className="no-scrollbar w-[280px] shrink-0 border-studio-border p-2 max-sm:flex sm:px-3 max-sm:w-full max-sm:overflow-x-auto max-sm:border-b sm:border-r">
            {tabs.map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setPart(0);
                }}
                className={`flex h-12 w-full shrink-0 items-center rounded-lg px-6 text-left text-base whitespace-nowrap max-sm:w-auto max-sm:px-4 ${tab === t ? "bg-chip font-medium" : "hover:bg-hover"}`}
              >
                {t}
              </button>
            ))}
          </nav>
          <div className="min-w-0 flex-1 overflow-y-auto px-8 pb-6 max-sm:px-6">
            {TABS[tab].length > 0 && settings && (
              <div className="no-scrollbar -mx-8 flex gap-10 overflow-x-auto border-b border-studio-border px-8 pt-4 max-sm:-mx-6 max-sm:gap-6 max-sm:px-6">
                {TABS[tab].map((name, i) => (
                  <button key={name} onClick={() => setPart(i)} className={tabStyle(part === i)}>
                    {name}
                  </button>
                ))}
              </div>
            )}
            <div className="max-w-[640px] pt-6">
              {tab === "Permissions" ? (
                <Permissions />
              ) : (
                <fieldset key={`${tab} ${part}`} disabled={!canEdit && TABS[tab][part] !== "Feature eligibility"} className="contents">
                  {page()}
                </fieldset>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-studio-border px-6 py-4">
          <button onClick={() => setOpen(false)} className={secondary}>
            Close
          </button>
          <button
            disabled={!dirty || !canEdit}
            onClick={async () => {
              if (!settings) return;
              const result = await saveSettings(settings);
              if (result.error) return toast(result.error);
              setSaved(JSON.stringify(settings));
              toast("Settings saved");
            }}
            className={primary}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
