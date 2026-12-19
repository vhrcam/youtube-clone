import { run } from "../../lib/db";
import { endScreenStart, TEMPLATES, type EndScreenElement, type InfoCard } from "../../lib/endscreenLayout";
import { newId } from "../../lib/ids";

const template = (name: string) => TEMPLATES.find((t) => t.name === name)!.slots;

export async function seedEndScreens() {
  const { rows: videos } = await run(
    `select v.id, v.channel_id, v.duration, c.user_id from videos v join channels c on c.id = v.channel_id
     where v.status = 'ready' and v.visibility = 'public' and v.is_short = 0 and v.duration >= 60 and v.premiere_at is null
       and (v.live is null or v.live = 'ended') and c.handle != 'rileycarter'`,
  );
  let screens = 0;
  let cards = 0;
  for (const v of videos) {
    const id = v.id as string;
    const duration = Number(v.duration);
    const { rows: others } = await run(
      "select id from videos where channel_id = ? and id != ? and status = 'ready' and visibility = 'public' and is_short = 0 and live is not 'live' order by views desc",
      [v.channel_id, id],
    );
    if (!others.length) continue;
    const { rows: lists } = await run(
      `select p.id from playlists p where p.user_id = ? and p.visibility = 'public' and p.kind = 'custom'
         and (select count(*) from playlist_items i where i.playlist_id = p.id) >= 2 order by p.created_at limit 1`,
      [v.user_id],
    );
    const playlist = lists[0]?.id as string | undefined;
    const variant = id.charCodeAt(0) % 3;
    const name = playlist && variant === 0 ? "1 video, 1 playlist, 1 subscribe" : others.length >= 2 ? "2 videos, 1 subscribe" : "1 video, 1 subscribe";
    let videoSlot = 0;
    const elements: EndScreenElement[] = template(name).map((s) => {
      const el: EndScreenElement = { id: newId(), kind: s.kind, left: s.left, top: s.top, start: endScreenStart(duration) };
      if (s.kind === "video") el.pick = videoSlot++ === 0 ? "best" : "recent";
      if (s.kind === "playlist") el.target = playlist;
      return el;
    });
    const added = await run("insert or ignore into end_screens (video_id, elements, updated_at) values (?, ?, ?)", [id, JSON.stringify(elements), Date.now()]);
    screens += added.rowsAffected;
    if (duration < 120) continue;
    const list: InfoCard[] = [{ id: newId(), kind: "video", target: others[0].id as string, at: Math.round(duration * 0.3) }];
    if (playlist && duration >= 300) list.push({ id: newId(), kind: "playlist", target: playlist, at: Math.round(duration * 0.6) });
    const addedCards = await run("insert or ignore into info_cards (video_id, cards, updated_at) values (?, ?, ?)", [id, JSON.stringify(list), Date.now()]);
    cards += addedCards.rowsAffected;
  }
  console.log(`end screens: ${screens} new, cards: ${cards} new`);
}
