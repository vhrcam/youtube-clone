"use server";

import { access, DENIED } from "../access";
import { type HomeLayout, homeLayout } from "../channelHome";
import { placeholders, run } from "../db";
import { FOR_YOU_KINDS, MAX_PICKS, MAX_SECTIONS, REPEATABLE, SECTION_TYPES, type ForYouKind, type HomeSection } from "../homeSections";
import { PUBLIC } from "../videos";

const texts = (value: unknown) => (Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string"))] : []).slice(0, MAX_PICKS);

export async function saveHomeTab(input: HomeLayout) {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const channelId = me.channel.id;
  const saved = await homeLayout(channelId);
  const allowed = async (key: "trailer" | "featured") => {
    const id = input[key];
    if (!id || id === saved[key]) return true;
    const { rows } = await run(`select v.channel_id from videos v where v.id = ? and ${PUBLIC} and v.is_short = 0`, [id]);
    return rows.length > 0 && (key === "featured" || rows[0].channel_id === channelId);
  };
  const kept = async (ids: string[], sql: string, args: string[] = []) => {
    const found = new Set(ids.length ? (await run(`${sql} (${placeholders(ids.length)})`, [...args, ...ids])).rows.map((r) => r.id) : []);
    return ids.filter((id) => found.has(id));
  };
  const playlists = (ids: string[]) => kept(ids, "select p.id from playlists p join channels c on c.user_id = p.user_id where c.id = ? and p.visibility = 'public' and p.kind = 'custom' and p.id in", [channelId]);
  if (!(await allowed("trailer"))) return { error: "Choose one of your public videos" };
  if (!(await allowed("featured"))) return { error: "Choose a public video" };
  if (!Array.isArray(input.sections) || input.sections.length > MAX_SECTIONS) return { error: `You can add up to ${MAX_SECTIONS} sections` };
  const sections: HomeSection[] = [];
  for (const s of input.sections) {
    if (!SECTION_TYPES.includes(s.type)) return { error: "Something went wrong" };
    if (!REPEATABLE.includes(s.type) && sections.some((x) => x.type === s.type)) continue;
    const title = String(s.title ?? "").trim().slice(0, 100);
    if (s.type === "playlist") {
      const [playlistId] = await playlists(texts([s.playlistId]));
      if (!playlistId) return { error: "Choose a public playlist for each Single playlist section" };
      sections.push({ type: s.type, playlistId });
    } else if (s.type === "multiple") {
      const playlistIds = await playlists(texts(s.playlistIds));
      if (!title || !playlistIds.length) return { error: "Add a title and at least one public playlist to each Multiple playlists section" };
      sections.push({ type: s.type, title, playlistIds });
    } else if (s.type === "channels") {
      const channelIds = await kept(texts(s.channelIds).filter((id) => id !== channelId), "select id from channels where hidden_at is null and id in");
      if (!channelIds.length) return { error: "Add at least one channel to each Featured channels section" };
      sections.push({ type: s.type, channelIds, ...(title ? { title } : {}) });
    } else if (s.type === "foryou") {
      const kinds = texts(s.kinds).filter((k): k is ForYouKind => k in FOR_YOU_KINDS);
      sections.push({ type: s.type, ...(kinds.length ? { kinds } : {}), ...(s.recent ? { recent: true } : {}) });
    } else sections.push({ type: s.type });
  }
  await run("update channels set home_off = ?, trailer_id = ?, featured_id = ?, sections = ? where id = ?", [Number(!input.home), input.trailer, input.featured, JSON.stringify(sections), channelId]);
  return { ok: true as const };
}
