import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { run } from "./db";
import { liveDir, runsIn } from "./ingest";
import { viewer } from "./session";
import { streamAccess } from "./stream";
import { LATENCIES, type StreamSettings, streamSettings } from "./streamTypes";

const EDGE_SEGMENTS = 5;

type From = StreamSettings["from"];
type Part = { run: number; init: string; uri: string; duration: number };

const runs = async (id: string) => runsIn(await readdir(liveDir(id)).catch(() => []));
const read = (id: string, ...file: (string | number)[]) => readFile(path.join(liveDir(id), ...file.map(String)), "utf8").catch(() => "");

async function closest(id: string, n: number, name: string) {
  const names = (await readdir(path.join(liveDir(id), String(n))).catch(() => [])).filter((f) => /^\d+p$/.test(f));
  const off = (other: string) => Math.abs(parseInt(other) - parseInt(name));
  return names.sort((a, b) => off(a) - off(b))[0];
}

async function partsOf(id: string, name: string, from: From) {
  const parts: Part[] = [];
  for (const n of await runs(id)) {
    if (from && n < from.run) continue;
    const rung = await closest(id, n, name);
    const text = rung ? await read(id, n, rung, "index.m3u8") : "";
    const init = /#EXT-X-MAP:URI="([^"]+)"/.exec(text)?.[1];
    if (!init) continue;
    let end = 0;
    for (const [, seconds, file] of text.matchAll(/#EXTINF:([\d.]+),[^\n]*\n(?:#[^\n]*\n)*([^#\s]+)/g)) {
      end += Number(seconds);
      if (from?.run === n && end <= from.at) continue;
      parts.push({ run: n, init: `../${n}/${rung}/${init}`, uri: `../${n}/${rung}/${file}`, duration: Number(seconds) });
    }
  }
  return parts;
}

async function rungPlaylist(id: string, name: string, settings: StreamSettings, over: boolean, preview: boolean) {
  const parts = await partsOf(id, name, preview ? null : settings.from);
  if (!parts.length) return null;
  const sliding = preview || (!over && !settings.dvr);
  const first = sliding ? Math.max(0, parts.length - EDGE_SEGMENTS) : 0;
  const shown = parts.slice(first);
  const passed = new Set(parts.slice(0, first + 1).map((p) => p.run)).size - 1;
  const lines = [
    "#EXTM3U",
    "#EXT-X-VERSION:7",
    `#EXT-X-TARGETDURATION:${shown.reduce((top, p) => Math.max(top, Math.round(p.duration)), LATENCIES[settings.latency].segment)}`,
    `#EXT-X-MEDIA-SEQUENCE:${first}`,
    ...(passed ? [`#EXT-X-DISCONTINUITY-SEQUENCE:${passed}`] : []),
    ...(sliding ? [] : [`#EXT-X-PLAYLIST-TYPE:${over ? "VOD" : "EVENT"}`]),
    "#EXT-X-INDEPENDENT-SEGMENTS",
  ];
  let current = 0;
  for (const p of shown) {
    if (p.run !== current) {
      if (current) lines.push("#EXT-X-DISCONTINUITY");
      lines.push(`#EXT-X-MAP:URI="${p.init}"`);
      current = p.run;
    }
    lines.push(`#EXTINF:${p.duration.toFixed(3)},`, p.uri);
  }
  if (over) lines.push("#EXT-X-ENDLIST");
  return `${lines.join("\n")}\n`;
}

async function master(id: string, preview: boolean) {
  for (const n of (await runs(id)).reverse()) {
    const text = await read(id, n, "master.m3u8");
    if (!text) continue;
    const { fps } = JSON.parse((await read(id, n, "run.json")) || '{"fps":{}}') as { fps: Record<string, number> };
    const lines = ["#EXTM3U", "#EXT-X-VERSION:7", "#EXT-X-INDEPENDENT-SEGMENTS"];
    for (const [, info, name] of text.matchAll(/(#EXT-X-STREAM-INF:[^\n]+)\n(\d+p)\/index\.m3u8/g)) lines.push(`${info},FRAME-RATE=${(fps[name] ?? 30).toFixed(3)}`, `${name}/index.m3u8${preview ? "?preview=1" : ""}`);
    return `${lines.join("\n")}\n`;
  }
  return null;
}

export async function liveSeconds(id: string, from: From) {
  return (await partsOf(id, "144p", from)).reduce((sum, p) => sum + p.duration, 0);
}

export async function lastSegment(id: string) {
  const part = (await partsOf(id, "1080p", null)).at(-1);
  if (!part) return null;
  const file = (uri: string) => path.join(liveDir(id), uri.slice(3));
  const size = /RESOLUTION=(\d+)x(\d+)/.exec(await read(id, part.run, "master.m3u8"));
  return { file: `concat:${file(part.init)}|${file(part.uri)}`, vertical: Boolean(size && Number(size[2]) > Number(size[1])) };
}

export const liveReady = async (id: string) => Boolean(await master(id, false)) && (await partsOf(id, "144p", null)).length > 0;

const hidden = (settings: StreamSettings, n: number, file: string) => {
  const from = settings.from;
  if (!from || n > from.run) return false;
  return n < from.run || (/^\d+\.m4s$/.test(file) && (parseInt(file) + 1) * LATENCIES[settings.latency].segment <= from.at);
};

export async function liveFile(id: string, parts: string[], preview: boolean): Promise<{ body: NonSharedBuffer | string; private: boolean } | null> {
  const { rows } = await run("select v.live, v.stream, c.user_id from videos v join channels c on c.id = v.channel_id where v.id = ?", [id]);
  const r = rows[0];
  const settings = streamSettings(r?.stream);
  if (!settings) return null;
  const owner = async () => (await viewer())?.id === r.user_id;
  const open = r.live === "live" || r.live === "ended";
  if ((preview || !open) && !(await owner())) return null;
  const access = await streamAccess(id, true);
  if (!access) return null;

  const [first, second, third] = parts;
  let body: NonSharedBuffer | string | null = null;
  if (parts.length === 1 && first === "master.m3u8") body = await master(id, preview);
  else if (parts.length === 2 && second === "index.m3u8") body = await rungPlaylist(id, first, settings, r.live === "ended", preview);
  else if (parts.length === 3 && /^\d+$/.test(first) && /\.(m4s|mp4)$/.test(third)) {
    if (hidden(settings, Number(first), third) && !(await owner())) return null;
    body = await readFile(path.join(liveDir(id), first, second, third)).catch(() => null);
  }
  return body ? { body, private: access.private || preview || !open } : null;
}
