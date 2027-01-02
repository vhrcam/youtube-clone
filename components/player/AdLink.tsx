import Link from "next/link";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { adEvent } from "@/components/ads/track";
import type { Ad } from "@/lib/adTypes";
import { openedFrom } from "./tracking";

type Props = { ad: Ad; watch?: boolean; seconds?: number; onFollow?: () => void; className?: string; style?: CSSProperties; label?: string; children: ReactNode };

export default function AdLink({ ad, watch, seconds = 0, onFollow, label, children, ...rest }: Props) {
  const href = watch ? `/watch?v=${ad.videoId}` : ad.href;
  const follow = (e: MouseEvent) => {
    adEvent(ad.id, "click", seconds);
    if (/^\/(watch|shorts)/.test(href)) openedFrom("ad", ad.videoId, e);
    onFollow?.();
  };
  if (/^https?:/.test(href)) {
    return (
      <a href={href} target="_blank" rel="noopener" aria-label={label} onClick={follow} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} aria-label={label} onClick={follow} {...rest}>
      {children}
    </Link>
  );
}
