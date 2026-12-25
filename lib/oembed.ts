import "server-only";
import { BRAND } from "./brand";
import { run } from "./db";
import { getPlaylist } from "./playlists";
import { getVideo } from "./videos";
import { escapeXml } from "./xml";

const BOX = 200;
const ALLOW = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

export type OEmbed = Record<string, string | number>;

type Player = { title: string; author: { name: string; handle: string | null }; src: string; titled: boolean; vertical: boolean; thumb: { id: string; vertical: boolean } | null };

async function videoPlayer(id: string, vertical: boolean): Promise<Player | number> {
  if (!/^[\w-]{11}$/.test(id)) return 400;
  const video = await getVideo(id);
  if (!video) return (await run("select 1 from videos where id = ? and visibility = 'private'", [id])).rows.length ? 403 : 404;
  if (video.status !== "ready" && video.live !== "live" && !video.replay && !video.waiting) return 404;
  if (!video.embeddable || video.locked) return 401;
  return { title: video.title, author: video.channel, src: `/embed/${id}?feature=oembed`, titled: true, vertical, thumb: { id, vertical: video.isShort } };
}

async function playlistPlayer(id: string): Promise<Player | number> {
  const { rows } = await run("select p.visibility, c.hidden_at from playlists p left join channels c on c.user_id = p.user_id where p.id = ?", [id]);
  if (!rows[0]) return 400;
  const list = rows[0].visibility === "private" || rows[0].hidden_at ? null : await getPlaylist(id, null);
  if (!list) return 403;
  const first = list.firstVideo ? await getVideo(list.firstVideo) : null;
  return {
    title: list.title,
    author: list.owner,
    src: `/embed/videoseries?list=${id}`,
    titled: false,
    vertical: false,
    thumb: first && { id: first.id, vertical: first.isShort },
  };
}

function find(target: string, base: string) {
  if (!URL.canParse(target, base)) return 404;
  const url = new URL(target, base);
  if (url.host !== new URL(base).host) return 404;
  if (url.pathname === "/watch") return videoPlayer(url.searchParams.get("v") ?? "", false);
  if (url.pathname.startsWith("/shorts/")) return videoPlayer(url.pathname.split("/")[2], true);
  if (url.pathname === "/playlist") return playlistPlayer(url.searchParams.get("list") ?? "");
  return 404;
}

export async function oembed(target: string, base: string, maxWidth: number, maxHeight: number): Promise<OEmbed | number> {
  const player = await find(target, base);
  if (typeof player === "number") return player;
  const [w, h] = player.vertical ? [9, 16] : [16, 9];
  const scale = Math.min((maxWidth || BOX) / w, (maxHeight || BOX) / h);
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  const title = player.titled ? ` title="${escapeXml(player.title)}"` : "";
  return {
    title: player.title,
    author_name: player.author.name,
    ...(player.author.handle ? { author_url: `${base}/@${player.author.handle}` } : {}),
    type: "video",
    height,
    width,
    version: "1.0",
    provider_name: BRAND,
    provider_url: `${base}/`,
    ...(player.thumb
      ? { thumbnail_height: player.thumb.vertical ? 1280 : 720, thumbnail_width: player.thumb.vertical ? 720 : 1280, thumbnail_url: `${base}/vi/${player.thumb.id}/hqdefault.jpg` }
      : {}),
    html: `<iframe width="${width}" height="${height}" src="${escapeXml(base + player.src)}" frameborder="0" allow="${ALLOW}" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen${title}></iframe>`,
  };
}

export const oembedXml = (data: OEmbed) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<oembed>${Object.entries(data)
    .map(([key, value]) => `<${key}>${escapeXml(value)}</${key}>`)
    .join("")}</oembed>`;
