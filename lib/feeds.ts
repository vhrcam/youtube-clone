import "server-only";
import { run } from "./db";
import { PLAYLIST_ORDER } from "./playlists";
import { PUBLIC } from "./videos";
import { escapeXml } from "./xml";

const MAX = 15;
const COLUMNS = "v.id, v.title, v.description, v.is_short, v.views, v.likes, v.published_at, v.updated_at, c.id channel_id, c.name channel_name";

type Row = Record<string, unknown>;

const time = (ms: unknown) => new Date(Number(ms)).toISOString().replace(/\.\d+Z$/, "+00:00");
const channelUrl = (base: string, id: unknown) => `${base}/channel/${id}`;

function author(base: string, name: unknown, channelId: unknown, indent: string) {
  const uri = channelId ? `\n${indent} <uri>${channelUrl(base, channelId)}</uri>` : "";
  return `${indent}<author>\n${indent} <name>${escapeXml(name as string)}</name>${uri}\n${indent}</author>`;
}

function entry(base: string, r: Row) {
  const [width, height] = r.is_short ? [720, 1280] : [1280, 720];
  const title = escapeXml(r.title as string);
  return ` <entry>
  <id>yt:video:${r.id}</id>
  <yt:videoId>${r.id}</yt:videoId>
  <yt:channelId>${r.channel_id}</yt:channelId>
  <title>${title}</title>
  <link rel="alternate" href="${base}/${r.is_short ? "shorts/" : "watch?v="}${r.id}"/>
${author(base, r.channel_name, r.channel_id, "  ")}
  <published>${time(r.published_at)}</published>
  <updated>${time(r.updated_at)}</updated>
  <media:group>
   <media:title>${title}</media:title>
   <media:content url="${base}/embed/${r.id}" type="text/html" width="640" height="390"/>
   <media:thumbnail url="${base}/vi/${r.id}/hqdefault.jpg" width="${width}" height="${height}"/>
   <media:description>${escapeXml(r.description as string)}</media:description>
   <media:community>
    <media:starRating count="${r.likes}" average="5.00" min="1" max="5"/>
    <media:statistics views="${r.views}"/>
   </media:community>
  </media:group>
 </entry>`;
}

function feed(base: string, query: string, head: string, rows: Row[]) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
 <link rel="self" href="${base}/feeds/videos.xml?${query}"/>
${head}
${rows.map((r) => `${entry(base, r)}\n`).join("")}</feed>
`;
}

export async function channelFeed(base: string, id: string) {
  const [channel, videos] = await Promise.all([
    run("select name, created_at from channels where id = ? and hidden_at is null", [id]),
    run(`select ${COLUMNS} from videos v join channels c on c.id = v.channel_id where c.id = ? and ${PUBLIC} order by v.published_at desc limit ?`, [id, MAX]),
  ]);
  const c = channel.rows[0];
  if (!c) return null;
  const short = id.replace(/^UC/, "");
  const head = ` <id>yt:channel:${short}</id>
 <yt:channelId>${short}</yt:channelId>
 <title>${escapeXml(c.name as string)}</title>
 <link rel="alternate" href="${channelUrl(base, id)}"/>
${author(base, c.name, id, " ")}
 <published>${time(c.created_at)}</published>`;
  return feed(base, `channel_id=${id}`, head, videos.rows);
}

export async function playlistFeed(base: string, id: string) {
  const [playlist, videos] = await Promise.all([
    run(
      `select p.title, p.created_at, c.id channel_id, coalesce(c.name, trim(u.first_name || ' ' || u.last_name)) owner
       from playlists p join users u on u.id = p.user_id left join channels c on c.user_id = p.user_id
       where p.id = ? and p.visibility != 'private' and c.hidden_at is null`,
      [id],
    ),
    run(
      `select ${COLUMNS} from playlist_items i join videos v on v.id = i.video_id join channels c on c.id = v.channel_id
       where i.playlist_id = ? and ${PUBLIC} order by ${PLAYLIST_ORDER} limit ?`,
      [id, MAX],
    ),
  ]);
  const p = playlist.rows[0];
  if (!p) return null;
  const channel = p.channel_id ? `\n <yt:channelId>${String(p.channel_id).replace(/^UC/, "")}</yt:channelId>` : "";
  const head = ` <id>yt:playlist:${id}</id>
 <yt:playlistId>${id}</yt:playlistId>${channel}
 <title>${escapeXml(p.title as string)}</title>
${author(base, p.owner, p.channel_id, " ")}
 <published>${time(p.created_at)}</published>`;
  return feed(base, `playlist_id=${id}`, head, videos.rows);
}
