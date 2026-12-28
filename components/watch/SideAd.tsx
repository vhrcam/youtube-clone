"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { onAdBlocked, openAdCenter } from "@/components/ads/AdCenter";
import { useImpression } from "@/components/ads/track";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import AdLink from "@/components/player/AdLink";
import { adStore } from "@/components/player/ads";
import Thumbnail from "@/components/video/Thumbnail";
import type { Ad } from "@/lib/adTypes";

const pill = "flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium";

function Info({ ad, className }: { ad: Ad; className: string }) {
  return (
    <button aria-label="My Ad Center" title="My Ad Center" onClick={() => openAdCenter(ad)} className={`absolute flex size-10 items-center justify-center rounded-full ${className}`}>
      <Icon name="more" />
    </button>
  );
}

function Companion({ ad }: { ad: Ad }) {
  return (
    <div className="relative mb-4 overflow-hidden rounded-xl border border-divider">
      <AdLink ad={ad} className="block" label={ad.title}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ad.thumbnail} alt="" className="block max-h-[200px] w-full object-cover" />
        <span className="flex h-20 items-center p-4">
          <Avatar src={ad.channel.avatar} name={ad.channel.name} size={48} />
          <span className="mx-3 min-w-0 flex-1">
            <span translate="no" className="block truncate text-base leading-[22px]">{ad.title}</span>
            <span className="mt-1 block truncate text-xs leading-[18px] text-muted">
              <span className="font-medium text-text">Sponsored</span> · {ad.site}
            </span>
          </span>
          <span className={`${pill} max-w-[140px] shrink-0 bg-blue text-white dark:text-[#0f0f0f]`}>
            <span className="truncate">{ad.cta}</span>
          </span>
        </span>
      </AdLink>
      <Info ad={ad} className="top-1 right-1 bg-black/60 text-white hover:bg-black/80" />
    </div>
  );
}

function InFeed({ ad }: { ad: Ad }) {
  const ref = useImpression(ad.id);
  return (
    <div ref={ref} className="mb-4">
      <div className="flex gap-3">
        <AdLink ad={ad} watch className="w-[62.4%] shrink-0">
          <Thumbnail src={ad.thumbnail} duration={ad.duration} progress={null} rounded="rounded-lg" />
        </AdLink>
        <div className="relative min-w-0 flex-1 pr-6">
          <AdLink ad={ad} watch>
            <h3 translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{ad.title}</h3>
          </AdLink>
          <p className="mt-1 line-clamp-2 text-xs leading-[18px] text-muted">
            <span className="font-medium text-text">Sponsored</span> · <span translate="no">{ad.channel.name}</span>
          </p>
          <Info ad={ad} className="-top-2 -right-3 hover:bg-hover" />
        </div>
      </div>
      <div className="mt-2 flex gap-2">
        <AdLink ad={ad} watch className={`${pill} flex-1 bg-chip hover:bg-chip-hover`}>
          <Icon name="playSmall" size={20} />
          Watch
        </AdLink>
        {ad.cta !== "Watch now" && (
          <AdLink ad={ad} className={`${pill} flex-1 bg-blue text-white hover:opacity-90 dark:text-[#0f0f0f]`}>
            <span className="truncate">{ad.cta}</span>
            {/^https?:/.test(ad.href) && <Icon name="external" size={18} className="shrink-0" />}
          </AdLink>
        )}
      </div>
    </div>
  );
}

export default function SideAd({ videoId, ad, waits }: { videoId: string; ad: Ad | null; waits: boolean }) {
  const player = useSyncExternalStore(adStore.subscribe, adStore.get, adStore.server);
  const [blocked, setBlocked] = useState<string[]>([]);
  useEffect(() => onAdBlocked((id) => setBlocked((list) => [...list, id])), []);

  const here = player.videoId === videoId;
  const ran = here ? player.last : null;
  const shown = ran ?? (waits && (!here || player.held) ? null : ad);
  if (!shown) return null;
  if (blocked.includes(shown.channel.id)) return <div className="mb-4 rounded-xl bg-chip p-4 text-center text-sm font-medium">You won&apos;t see ads from this advertiser anymore</div>;
  return ran ? <Companion key={ran.id} ad={ran} /> : <InFeed key={shown.id} ad={shown} />;
}
