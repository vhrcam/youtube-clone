import "server-only";
import type { Metadata } from "next";
import { BRAND } from "./brand";
import type { Channel } from "./channels";
import { run } from "./db";
import { origin } from "./origin";
import type { Post } from "./posts";
import type { VideoDetail } from "./videos";

const SITE = "@youtube";
const MAX = 160;

type Image = { url: string; width?: number; height?: number };
type OpenGraph = NonNullable<Metadata["openGraph"]>;
type Tags = { title: string; description: string; path: string; image: Image | null; large?: boolean; full?: boolean; og: OpenGraph; types?: Record<string, { url: string; title: string }[]>; other?: Record<string, string> };

export function clip(text: string) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > MAX ? `${flat.slice(0, MAX - 3)}...` : flat;
}

export async function shareTags({ title, description, path, image, large, full, og, types, other }: Tags): Promise<Metadata> {
  const base = await origin();
  const url = base + path;
  const short = clip(description);
  const text = full ? description.trim() : short;
  const images = image ? [{ ...image, url: base + image.url }] : [];
  return {
    ...(short ? { description: short } : {}),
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

export async function channelTags(channel: Channel): Promise<Metadata> {
  if (channel.hidden) return { title: channel.name };
  const base = await origin();
  const { rows } = await run("select keywords from channels where id = ?", [channel.id]);
  const keywords = String(rows[0]?.keywords ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  return {
    title: channel.name,
    ...(keywords.length ? { keywords } : {}),
    ...(await shareTags({
      title: channel.name,
      description: channel.description,
      path: `/channel/${channel.id}`,
      image: channel.avatar ? { url: channel.avatar, width: 800, height: 800 } : null,
      full: true,
      og: { type: "profile" },
      types: { "application/rss+xml": [{ url: `${base}/feeds/videos.xml?channel_id=${channel.id}`, title: "RSS" }] },
    })),
  };
}

export async function postTags(post: Post): Promise<Metadata> {
  const text = clip(post.text);
  if (post.locked || post.scheduledAt !== null) return { title: post.channel.name };
  const title = text || post.channel.name;
  return { title, ...(await shareTags({ title, description: text, path: `/post/${post.id}`, image: post.cover ? { url: post.cover } : null, og: { type: "article" } })) };
}
