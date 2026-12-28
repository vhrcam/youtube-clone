"use client";

import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon, type IconName } from "@/components/icons";
import { openReport } from "@/components/shell/ReportDialog";
import { loadAdInfo, saveAdPreference, setPersonalizedAds } from "@/lib/actions/ads";
import type { Ad } from "@/lib/adTypes";
import { GOOGLE } from "@/lib/brand";

type Target = Pick<Ad, "id" | "title" | "channel">;
type Info = NonNullable<Awaited<ReturnType<typeof loadAdInfo>>>;

export const openAdCenter = (ad: Target) => window.dispatchEvent(new CustomEvent<Target>("yt:adcenter", { detail: ad }));

export function onAdBlocked(fn: (channelId: string) => void) {
  const listen = (e: Event) => fn((e as CustomEvent<string>).detail);
  window.addEventListener("yt:adblocked", listen);
  return () => window.removeEventListener("yt:adblocked", listen);
}

export function onAdCenterClosed(fn: () => void) {
  window.addEventListener("yt:adcenterclosed", fn);
  return () => window.removeEventListener("yt:adcenterclosed", fn);
}

function Choice({ icon, label, on, onClick }: { icon: IconName; label: string; on?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={on} className="flex flex-1 flex-col items-center gap-2 rounded-xl py-3 text-xs hover:bg-hover">
      <span className={`flex size-10 items-center justify-center rounded-full ${on ? "bg-text text-bg" : "bg-chip"}`}>
        <Icon name={icon} />
      </span>
      {label}
    </button>
  );
}

export default function AdCenter() {
  const [ad, setAd] = useState<Target | null>(null);
  const [info, setInfo] = useState<Info | null>(null);

  const close = useCallback(() => {
    setAd(null);
    window.dispatchEvent(new Event("yt:adcenterclosed"));
  }, []);

  useEffect(() => {
    const open = async (e: Event) => {
      const target = (e as CustomEvent<Target>).detail;
      setInfo(null);
      setAd(target);
      setInfo(await loadAdInfo(target.id));
    };
    window.addEventListener("yt:adcenter", open);
    return () => window.removeEventListener("yt:adcenter", open);
  }, []);

  useEffect(() => {
    if (!ad) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [ad, close]);

  if (!ad) return null;

  const prefer = async (value: "like" | "block") => {
    if (!info) return;
    const next = info.preference === value ? null : value;
    setInfo({ ...info, preference: next });
    await saveAdPreference(ad.id, next);
    if (next === "block") window.dispatchEvent(new CustomEvent("yt:adblocked", { detail: ad.channel.id }));
  };

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={close}>
      <div role="dialog" aria-label="My Ad Center" className="flex max-h-full w-[440px] max-w-full flex-col overflow-hidden rounded-xl bg-menu" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between py-2 pr-2 pl-6">
          <h2 className="text-xl leading-7 font-bold">My Ad Center</h2>
          <button aria-label="Close" onClick={close} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 pb-6 text-sm leading-5">
          <div className="flex items-center gap-3 rounded-xl bg-chip p-3">
            <Avatar src={ad.channel.avatar} name={ad.channel.name} size={40} />
            <div className="min-w-0">
              <p translate="no" className="truncate font-medium">{ad.title}</p>
              <p className="truncate text-muted">Sponsored · <span translate="no">{ad.channel.name}</span></p>
            </div>
          </div>
          <div className="mt-2 flex">
            <Choice icon={info?.preference === "like" ? "likedFilled" : "liked"} label={info?.preference === "like" ? "Liked" : "Like"} on={info?.preference === "like"} onClick={() => prefer("like")} />
            <Choice icon="block" label={info?.preference === "block" ? "Blocked" : "Block"} on={info?.preference === "block"} onClick={() => prefer("block")} />
            <Choice
              icon="flag"
              label="Report"
              onClick={() => {
                close();
                if (info?.videoId) openReport({ videoId: info.videoId });
              }}
            />
          </div>
          {info?.preference === "block" && <p className="mt-1 text-center text-xs text-muted">You won&apos;t see ads from <span translate="no">{ad.channel.name}</span> anymore</p>}
          <h3 className="mt-4 text-base leading-[22px] font-bold">About this advertiser</h3>
          <dl className="mt-2 grid grid-cols-[96px_1fr] gap-y-1">
            <dt className="text-muted">Advertiser</dt>
            <dd translate="no">{ad.channel.name}</dd>
            <dt className="text-muted">Location</dt>
            <dd>{info?.country ?? "–"}</dd>
          </dl>
          <h3 className="mt-5 text-base leading-[22px] font-bold">Why you&apos;re seeing this ad</h3>
          {info ? (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {info.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : (
            <div className="mt-2 h-16 rounded bg-skeleton" />
          )}
          {info?.signedIn && (
            <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 border-t border-divider pt-4">
              <span>
                <span className="block font-medium">Personalized ads</span>
                <span className="block text-muted">Use your {GOOGLE} activity to choose the ads you see</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={info.personalized}
                onChange={(e) => {
                  setInfo({ ...info, personalized: e.target.checked });
                  setPersonalizedAds(e.target.checked);
                }}
                className="peer sr-only"
              />
              <span aria-hidden className={`relative h-3.5 w-9 shrink-0 rounded-full transition-colors ${info.personalized ? "bg-blue/50" : "bg-text/30"}`}>
                <span className={`absolute -top-[3px] size-5 rounded-full shadow transition-transform ${info.personalized ? "translate-x-4 bg-blue" : "bg-white dark:bg-[#bdbdbd]"}`} />
              </span>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
