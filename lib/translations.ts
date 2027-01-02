import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { batch, run } from "./db";
import { isDisplayLanguage, LANGUAGE_COOKIE } from "./displayLanguages";
import { isLanguage, pickLanguage } from "./languages";
import { viewer } from "./session";

export const preferredLanguages = cache(async (): Promise<string[]> => {
  const me = await viewer();
  const { rows } = me ? await run("select languages from users where id = ?", [me.id]) : { rows: [] };
  const saved = rows[0]?.languages ? (JSON.parse(rows[0].languages as string) as string[]) : [];
  if (saved.length) return saved;
  const shown = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  return [isDisplayLanguage(shown) ? shown.replace("iw", "he") : "en"];
});

type Row = Awaited<ReturnType<typeof run>>["rows"][number];

// Rows have an id, a lang and the original language. Gives the one row per id that the viewer should see.
function pickRows(rows: Row[], preferred: string[]) {
  const found = new Map<string, Row>();
  for (const [id, own] of Map.groupBy(rows, (r) => r.id as string)) {
    const lang = pickLanguage(own[0].original as string | null, own.map((r) => r.lang as string), preferred);
    const row = own.find((r) => r.lang === lang);
    if (row) found.set(id, row);
  }
  return found;
}

type Translation = { lang: string; title: string | null; description: string | null; thumb: string | null };

export async function translations(videoIds: string[]) {
  const preferred = await preferredLanguages();
  const { rows } = await run(
    `select l.video_id id, l.lang, l.title, l.description, l.thumb, v.language original from video_languages l join videos v on v.id = l.video_id
     where l.video_id in (select value from json_each(?)) and (l.title is not null or l.thumb is not null)`,
    [JSON.stringify(videoIds)],
  );
  return pickRows(rows, preferred) as Map<string, unknown> as Map<string, Translation>;
}

export async function translatedThumb(videoId: string, lang: string | null) {
  if (!lang) return null;
  const { rows } = await run("select thumb from video_languages where video_id = ? and lang = ?", [videoId, lang]);
  return (rows[0]?.thumb ?? null) as string | null;
}

export type ChannelText = { lang: string; name: string; description: string };

export async function channelTexts(channelId: string): Promise<ChannelText[]> {
  const { rows } = await run("select lang, name, description from channel_languages where channel_id = ?", [channelId]);
  return rows.map((r) => ({ lang: r.lang as string, name: r.name as string, description: r.description as string }));
}

export async function saveChannelTexts(channelId: string, language: string, texts: ChannelText[]) {
  const clean = texts
    .map((t) => ({ lang: String(t.lang), name: String(t.name).trim().slice(0, 50), description: String(t.description).slice(0, 1000) }))
    .filter((t) => isLanguage(t.lang) && t.lang !== language && t.name);
  await batch([
    { sql: "update channels set language = ? where id = ?", args: [isLanguage(language) ? language : null, channelId] },
    { sql: "delete from channel_languages where channel_id = ?", args: [channelId] },
    ...clean.map((t) => ({ sql: "insert or replace into channel_languages (channel_id, lang, name, description, updated_at) values (?, ?, ?, ?, ?)", args: [channelId, t.lang, t.name, t.description, Date.now()] })),
  ]);
}

async function textsFor(items: { id: string }[], sql: string) {
  const [preferred, { rows }] = await Promise.all([preferredLanguages(), run(sql, [JSON.stringify([...new Set(items.map((i) => i.id))])])]);
  return pickRows(rows, preferred);
}

export async function localizeChannels<T extends { id: string; name: string; description?: string }>(channels: T[]): Promise<T[]> {
  const found = await textsFor(
    channels,
    `select l.channel_id id, l.lang, l.name, l.description, c.language original from channel_languages l join channels c on c.id = l.channel_id
     where l.channel_id in (select value from json_each(?))`,
  );
  return channels.map((c) => {
    const text = found.get(c.id);
    return text ? { ...c, name: text.name as string, ...(c.description != null && { description: (text.description as string) || c.description }) } : c;
  });
}

export type PlaylistText = { lang: string; title: string; description: string };

export async function playlistTexts(playlistId: string): Promise<PlaylistText[]> {
  const { rows } = await run("select lang, title, description from playlist_languages where playlist_id = ?", [playlistId]);
  return rows.map((r) => ({ lang: r.lang as string, title: r.title as string, description: r.description as string }));
}

export async function localizePlaylists<T extends { id: string; title: string; description?: string }>(playlists: T[]): Promise<T[]> {
  const found = await textsFor(
    playlists,
    `select l.playlist_id id, l.lang, l.title, l.description, p.language original from playlist_languages l join playlists p on p.id = l.playlist_id
     where l.playlist_id in (select value from json_each(?))`,
  );
  return playlists.map((p) => {
    const text = found.get(p.id);
    return text ? { ...p, title: text.title as string, ...(p.description != null && { description: (text.description as string) || p.description }) } : p;
  });
}
