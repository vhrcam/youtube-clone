import "server-only";
import { run } from "./db";
import { newId, videoId } from "./ids";
import { videoDir } from "./media";
import { clearViewers, hasHost, publish, viewerCount } from "./live";
import { notify } from "./notifications";
import { writeThumbnail } from "./transcode";
import { indexVideo } from "./videos";
import { mediaUrl } from "./media";

export async function startStream(channelId: string, title: string, description: string, snapshot: Buffer | null, category = "People & Blogs") {
  const id = videoId();
  const now = Date.now();
  await run(
    `insert into videos (id, channel_id, title, description, visibility, status, live, live_started_at, published_at, created_at, updated_at, category)
     values (?, ?, ?, ?, 'public', 'ready', 'live', ?, ?, ?, ?, ?)`,
    [id, channelId, title, description, now, now, now, now, category],
  );
  if (snapshot) await writeThumbnail(snapshot, videoDir(id), "auto1", false).catch(() => {});
  await indexVideo(id);
  const subs = await run("select user_id from subscriptions where channel_id = ? and notify != 'none'", [channelId]);
  for (const s of subs.rows) await notify({ userId: s.user_id as string, type: "live", actorChannelId: channelId, videoId: id });
  return id;
}

export async function liveVideo(id: string) {
  const { rows } = await run(
    "select v.id, v.live, v.visibility, v.premiere_at, v.duration, c.user_id, c.id channel_id from videos v join channels c on c.id = v.channel_id where v.id = ?",
    [id],
  );
  return rows[0] ?? null;
}

export async function endStream(id: string) {
  await run("update videos set live = 'ended', live_ended_at = ?, status = 'uploading', peak_viewers = max(peak_viewers, ?), updated_at = ? where id = ? and live = 'live'", [
    Date.now(),
    viewerCount(id),
    Date.now(),
    id,
  ]);
  clearViewers(id);
  publish(`live:${id}`, "ended", {});
  publish(`broadcast:${id}`, "ended", {});
}

export async function addChat(videoIdValue: string, channel: { id: string; handle: string; name: string; avatar: string | null }, text: string) {
  const message = { id: newId(), text: text.trim().slice(0, 200), createdAt: Date.now(), author: channel };
  await run("insert into live_chat (id, video_id, channel_id, text, created_at) values (?, ?, ?, ?, ?)", [message.id, videoIdValue, channel.id, message.text, message.createdAt]);
  publish(`live:${videoIdValue}`, "chat", message);
  return message;
}

export async function recentChat(videoIdValue: string) {
  const { rows } = await run(
    `select m.id, m.text, m.created_at, c.id channel_id, c.handle, c.name, c.avatar_id from live_chat m join channels c on c.id = m.channel_id
     where m.video_id = ? order by m.created_at desc limit 100`,
    [videoIdValue],
  );
  return rows.reverse().map((r) => ({
    id: r.id as string,
    text: r.text as string,
    createdAt: Number(r.created_at),
    author: { id: r.channel_id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null) },
  }));
}

export async function abandonStream(id: string) {
  const { rows } = await run("select live from videos where id = ?", [id]);
  if (rows[0]?.live !== "live") return;
  await run("update videos set live = 'ended', live_ended_at = ?, status = 'failed', error = 'This live stream recording is not available.', updated_at = ? where id = ?", [Date.now(), Date.now(), id]);
  clearViewers(id);
  publish(`live:${id}`, "ended", {});
}

export async function sweepOrphanedStreams() {
  const { rows } = await run("select id from videos where live = 'live'");
  for (const r of rows) {
    const id = r.id as string;
    setTimeout(() => {
      if (!hasHost(id)) abandonStream(id).catch(() => {});
    }, 30_000);
  }
}
