"use server";

import { placeholders, run } from "../db";
import { MAX_FEATURED_CHANNELS, MAX_SECTIONS, REPEATABLE, SECTION_TYPES, type HomeSection } from "../homeSections";
import { viewer } from "../session";

export async function saveHomeTab(input: { trailer: string | null; featured: string | null; sections: HomeSection[] }) {
  const me = await viewer();
  if (!me?.channel) return { error: "Create a channel first" };
  const channelId = me.channel.id;
  const own = async (id: string | null) =>
    !id || (await run("select 1 from videos where id = ? and channel_id = ? and visibility = 'public' and status = 'ready' and is_short = 0", [id, channelId])).rows.length > 0;
  if (!(await own(input.trailer)) || !(await own(input.featured))) return { error: "Choose one of your public videos" };
  if (!Array.isArray(input.sections) || input.sections.length > MAX_SECTIONS) return { error: `You can add up to ${MAX_SECTIONS} sections` };
  const sections: HomeSection[] = [];
  for (const s of input.sections) {
    if (!SECTION_TYPES.includes(s.type)) return { error: "Something went wrong" };
    if (!REPEATABLE.includes(s.type) && sections.some((x) => x.type === s.type)) continue;
    if (s.type === "playlist") {
      const { rows } = await run("select 1 from playlists p join channels c on c.user_id = p.user_id where p.id = ? and c.id = ? and p.visibility = 'public'", [s.playlistId ?? "", channelId]);
      if (!rows.length) return { error: "Choose a public playlist for each Single playlist section" };
      sections.push({ type: "playlist", playlistId: s.playlistId });
    } else if (s.type === "channels") {
      const ids = (Array.isArray(s.channelIds) ? s.channelIds : []).filter((id) => typeof id === "string" && id !== channelId).slice(0, MAX_FEATURED_CHANNELS);
      const found = new Set(ids.length ? (await run(`select id from channels where id in (${placeholders(ids.length)})`, ids)).rows.map((r) => r.id as string) : []);
      if (!found.size) return { error: "Add at least one channel to each Featured channels section" };
      const title = String(s.title ?? "").trim().slice(0, 30);
      sections.push({ type: "channels", channelIds: ids.filter((id) => found.has(id)), ...(title ? { title } : {}) });
    } else sections.push({ type: s.type });
  }
  await run("update channels set trailer_id = ?, featured_id = ?, sections = ? where id = ?", [input.trailer, input.featured, JSON.stringify(sections), channelId]);
  return { ok: true as const };
}
