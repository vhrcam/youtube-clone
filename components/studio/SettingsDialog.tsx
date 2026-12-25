"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { loadSettings, saveSettings } from "@/lib/actions/studio";
import { CATEGORIES } from "@/lib/categories";
import { regionsByName } from "@/lib/regions";
import type { ChannelSettings } from "@/lib/studio";
import { useCan } from "./Access";
import CommunitySettings from "./CommunitySettings";
import { Box } from "./DetailsForm";
import Permissions from "./Permissions";

export const openStudioSettings = () => window.dispatchEvent(new CustomEvent("studio:settings"));

const TABS = ["General", "Channel", "Upload defaults", "Permissions", "Community", "Agreements"] as const;
type Tab = (typeof TABS)[number];

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR", "BRL", "MXN", "KRW", "GHS", "CHF", "SEK"];

const select = "mt-1 w-full bg-transparent text-[15px] outline-none";
const option = "bg-studio-card";

export default function SettingsDialog() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("General");
  const [sub, setSub] = useState<"basic" | "advanced">("basic");
  const [settings, setSettings] = useState<ChannelSettings | null>(null);
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(false);
  const canView = useCan("view");
  const canEdit = useCan("edit");
  const tabs = canView ? TABS : TABS.filter((t) => t === "Permissions");

  useEffect(() => {
    const show = async () => {
      setTab(canView ? "General" : "Permissions");
      setSub("basic");
      setOpen(true);
      setLoading(true);
      const s = await loadSettings();
      setSettings(s);
      setSaved(JSON.stringify(s));
      setLoading(false);
    };
    window.addEventListener("studio:settings", show);
    return () => window.removeEventListener("studio:settings", show);
  }, [canView]);

  if (!open) return null;
  const d = settings?.uploadDefaults;
  const set = (patch: Partial<ChannelSettings>) => settings && setSettings({ ...settings, ...patch });
  const setD = (patch: Partial<ChannelSettings["uploadDefaults"]>) => settings && setSettings({ ...settings, uploadDefaults: { ...settings.uploadDefaults, ...patch } });
  const dirty = settings != null && JSON.stringify(settings) !== saved;

  const subTabs = (
    <div className="mb-6 flex max-w-[640px] border-b border-studio-border">
      {(["basic", "advanced"] as const).map((key) => (
        <button key={key} onClick={() => setSub(key)} className={`h-12 border-b-[3px] px-6 text-[15px] ${sub === key ? "border-[#cc0000] font-medium" : "border-transparent text-muted"}`}>
          {key === "basic" ? "Basic info" : "Advanced settings"}
        </button>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div role="dialog" aria-label="Settings" className="flex h-[min(640px,100%)] w-[min(960px,100%)] flex-col overflow-hidden rounded-lg bg-studio-card shadow-xl">
        <h2 className="shrink-0 border-b border-studio-border px-6 py-4 text-xl font-medium">Settings</h2>
        <div className="flex min-h-0 flex-1">
          <nav className="w-56 shrink-0 border-r border-studio-border py-2">
            {tabs.map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setSub("basic");
                }}
                className={`flex h-12 w-full items-center px-6 text-left text-[15px] ${tab === t ? "bg-hover font-medium" : "hover:bg-hover"}`}
              >
                {t}
              </button>
            ))}
          </nav>
          <div className="min-w-0 flex-1 overflow-y-auto px-8 py-6">
            {tab === "Upload defaults" && d && subTabs}
            <fieldset disabled={!canEdit && tab !== "Permissions"} className="contents">
              {tab === "Permissions" && (!canView || settings) ? (
                <Permissions />
              ) : !settings ? (
                <p className="text-[15px] text-muted">{loading ? "Loading…" : "Create a channel to change these settings."}</p>
              ) : tab === "General" ? (
                <section className="max-w-[420px]">
                  <h3 className="mb-4 text-base font-medium">Default units</h3>
                  <Box label="Currency">
                    <select value={settings.currency} onChange={(e) => set({ currency: e.target.value })} className={select}>
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c} className={option}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Box>
                </section>
              ) : tab === "Channel" ? (
                <section className="max-w-[560px] space-y-6">
                  <div>
                    <h3 className="text-base font-medium">Country of residence</h3>
                    <p className="mt-1 mb-3 text-[13px] text-muted">Choose the country where you&apos;re currently a resident.</p>
                    <Box label="Country">
                      <select value={settings.country ?? ""} onChange={(e) => set({ country: e.target.value || null })} className={select}>
                        <option value="" className={option}>
                          None
                        </option>
                        {regionsByName().map((r) => (
                          <option key={r.code} value={r.name} className={option}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </Box>
                  </div>
                  <div>
                    <h3 className="text-base font-medium">Keywords</h3>
                    <p className="mt-1 mb-3 text-[13px] text-muted">Add keywords to help viewers find your channel, separated by commas.</p>
                    <Box label="Keywords" count={settings.keywords.length} max={500}>
                      <input value={settings.keywords} onChange={(e) => set({ keywords: e.target.value.slice(0, 500) })} placeholder="Enter keywords" className="mt-1 w-full bg-transparent text-[15px] outline-none" />
                    </Box>
                  </div>
                  <div>
                    <h3 className="text-base font-medium">Hype</h3>
                    <label className="mt-2 flex cursor-pointer items-start gap-3 text-[15px]">
                      <input type="checkbox" checked={settings.hype} onChange={(e) => set({ hype: e.target.checked })} className="mt-1 size-[18px] shrink-0 accent-[#065fd4]" />
                      <span>
                        Allow viewers to hype your videos
                        <span className="mt-0.5 block text-[13px] text-muted">Viewers can hype your eligible videos in their first 7 days to help them reach the Hype leaderboard.</span>
                      </span>
                    </label>
                  </div>
                  <div>
                    <h3 className="text-base font-medium">Other settings</h3>
                    <a href="/remove_content" target="_blank" rel="noreferrer" className="mt-2 inline-block text-[15px] text-blue hover:underline">
                      Remove YouTube Content
                    </a>
                  </div>
                </section>
              ) : tab === "Upload defaults" && d ? (
                <section className="max-w-[640px]">
                  {sub === "basic" ? (
                    <div className="space-y-5">
                      <Box label="Title" count={d.title.length} max={100}>
                        <input value={d.title} onChange={(e) => setD({ title: e.target.value.slice(0, 100) })} placeholder="Add a title" className="mt-1 w-full bg-transparent text-[15px] outline-none" />
                      </Box>
                      <Box label="Description" count={d.description.length} max={5000}>
                        <textarea value={d.description} onChange={(e) => setD({ description: e.target.value.slice(0, 5000) })} rows={5} placeholder="Tell viewers about your video" className="mt-1 w-full resize-y bg-transparent text-[15px] outline-none" />
                      </Box>
                      <Box label="Visibility">
                        <select value={d.visibility} onChange={(e) => setD({ visibility: e.target.value as typeof d.visibility })} className={select}>
                          <option value="private" className={option}>Private</option>
                          <option value="unlisted" className={option}>Unlisted</option>
                          <option value="public" className={option}>Public</option>
                        </select>
                      </Box>
                      <Box label="Tags">
                        <input
                          value={d.tags.join(", ")}
                          onChange={(e) => setD({ tags: e.target.value.split(",").map((t) => t.trimStart()) })}
                          placeholder="Add tag, separated by commas"
                          className="mt-1 w-full bg-transparent text-[15px] outline-none"
                        />
                      </Box>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <Box label="License">
                        <select value={d.license} onChange={(e) => setD({ license: e.target.value as typeof d.license })} className={select}>
                          <option value="youtube" className={option}>Standard YouTube License</option>
                          <option value="cc" className={option}>Creative Commons - Attribution</option>
                        </select>
                      </Box>
                      <Box label="Category">
                        <select value={d.category} onChange={(e) => setD({ category: e.target.value })} className={select}>
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c} className={option}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </Box>
                      <Box label="Comments">
                        <select value={d.comments} onChange={(e) => setD({ comments: e.target.value as typeof d.comments })} className={select}>
                          <option value="on" className={option}>Allow all comments</option>
                          <option value="hold_some" className={option}>Hold potentially inappropriate comments for review</option>
                          <option value="hold_all" className={option}>Hold all comments for review</option>
                          <option value="off" className={option}>Disable comments</option>
                        </select>
                      </Box>
                    </div>
                  )}
                </section>
              ) : tab === "Community" ? (
                <CommunitySettings value={settings.community} onChange={(community) => set({ community })} />
              ) : (
                <div className="flex flex-col items-center pt-16 text-center">
                  <Icon name="settings" size={64} className="text-muted" />
                  <p className="mt-4 text-[15px]">This page isn&apos;t available. Sorry about that.</p>
                </div>
              )}
            </fieldset>
          </div>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-studio-border px-6 py-3">
          <button onClick={() => setOpen(false)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
            Close
          </button>
          <button
            disabled={!dirty || !canEdit}
            onClick={async () => {
              if (!settings) return;
              const result = await saveSettings(settings);
              if ("ok" in result) {
                setSaved(JSON.stringify(settings));
                toast("Settings saved");
              }
            }}
            className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
