import "server-only";
import type { Metadata } from "next";
import { BRAND } from "./brand";
import { origin } from "./origin";
import type { VideoDetail } from "./videos";

const SITE = "@youtube";
const MAX = 160;

type Image = { url: string; width?: number; height?: number };
type OpenGraph = NonNullable<Metadata["openGraph"]>;
type Tags = { title: string; description: string; path: string; image: Image | null; large?: boolean; og: OpenGraph; types?: Record<string, { url: string; title: string }[]>; other?: Record<string, string> };

export function clip(text: string) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > MAX ? `${flat.slice(0, MAX - 3)}...` : flat;
}

export async function shareTags({ title, description, path, image, large, og, types, other }: Tags): Promise<Metadata> {
  const base = await origin();
  const url = base + path;
  const text = clip(description);
  const images = image ? [{ ...image, url: base + image.url }] : [];
  return {
    ...(text ? { description: text } : {}),
    alternates: { canonical: url, types },
    openGraph: { siteName: BRAND, url, title, ...(text ? { description: text } : {}), images, ...og },
    twitter: { card: large ? "summary_large_image" : "summary", site: SITE, title, ...(text ? { description: text } : {}), images: images.map((i) => i.url) },
    other: { "twitter:url": url, ...other },
  };
}

export async function videoTags(video: VideoDetail, short = false): Promise<Metadata> {
  if (video.visibility === "private") return { title: video.title };
  const base = await origin();
  const path = `${short ? "/shorts/" : "/watch?v="}${video.id}`;
  const embed = video.embeddable && !video.locked ? `${base}/embed/${video.id}` : null;
  const height = 720;
  const width = Math.round((height * (video.width || 16)) / (video.height || 9));
  const [w, h] = video.isShort ? [720, 1280] : [1280, 720];
  const oembed = (format: string) => [{ url: `${base}/oembed?format=${format}&url=${encodeURIComponent(base + path)}`, title: video.title }];
  return {
    title: video.title,
    ...(video.tags.length ? { keywords: video.tags } : {}),
    ...(await shareTags({
      title: video.title,
      description: video.description,
      path,
      image: { url: `/vi/${video.id}/maxresdefault.jpg`, width: w, height: h },
      large: true,
      og: { type: "video.other", ...(embed ? { videos: [{ url: embed, secureUrl: embed, type: "text/html", width, height }] } : {}) },
      ...(embed
        ? {
            types: { "application/json+oembed": oembed("json"), "text/xml+oembed": oembed("xml") },
            other: { "twitter:player": embed, "twitter:player:width": String(width), "twitter:player:height": String(height) },
          }
        : {}),
    })),
  };
}
