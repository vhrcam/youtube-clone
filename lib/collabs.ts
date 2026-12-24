import "server-only";
import { batch, placeholders, run } from "./db";
import { newId } from "./ids";
import { mediaUrl } from "./media";
import type { ChannelRef } from "./session";
import { indexVideo, thumbnailUrl } from "./videos";

const MAX = 10;
const INVITE_MS = 14 * 86_400_000;

export type Collaborator = { id: string; channel: ChannelRef; analytics: boolean; state: "active" | "pending" | "expired"; expiresAt: number };
export type Collaboration = { owner: ChannelRef; you: string; list: Collaborator[] };

export type CollabVideo = {
  id: string;
  invite: string;
  title: string;
  thumbnail: string;
  duration: number;
  isShort: boolean;
  visibility: string;
  views: number;
  publishedAt: number | null;
  owner: ChannelRef;
  analytics: boolean;
};

export type Invite = {
  id: string;
  state: Collaborator["state"];
  analytics: boolean;
  channel: ChannelRef;
  owner: ChannelRef;
  video: { id: string; title: string; description: string; thumbnail: string; isShort: boolean; visibility: string; ready: boolean };
};

type Row = Record<string, unknown>;

const PEOPLE = "x.id invite_id, x.analytics, x.created_at invited_at, x.accepted_at, c.id, c.handle, c.name, c.avatar_id, c.verified";

const toRef = (r: Row): ChannelRef => ({ id: r.id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null), verified: Boolean(r.verified) });
const expiry = (r: Row) => Number(r.invited_at) + INVITE_MS;
const stateOf = (r: Row, now: number): Collaborator["state"] => (r.accepted_at != null ? "active" : expiry(r) > now ? "pending" : "expired");

export async function collaborators(videoId: string, now = Date.now()): Promise<Collaborator[]> {
  const { rows } = await run(`select ${PEOPLE} from video_collaborators x join channels c on c.id = x.channel_id where x.video_id = ? order by x.accepted_at is null, x.accepted_at, x.created_at`, [videoId]);
  return rows.map((r) => ({ id: r.invite_id as string, channel: toRef(r), analytics: Boolean(r.analytics), state: stateOf(r, now), expiresAt: expiry(r) }));
}

export async function collaboration(videoId: string, you: string): Promise<Collaboration | null> {
  const [found, list] = await Promise.all([run("select c.id, c.handle, c.name, c.avatar_id, c.verified from videos v join channels c on c.id = v.channel_id where v.id = ?", [videoId]), collaborators(videoId)]);
  if (!found.rows[0]) return null;
  const owner = toRef(found.rows[0]);
  if (owner.id === you) return { owner, you, list };
  const active = list.filter((c) => c.state === "active");
  return active.some((c) => c.channel.id === you) ? { owner, you, list: active } : null;
}

export async function invite(videoId: string, channelId: string, analytics: boolean): Promise<{ id: string } | { error: string }> {
  const now = Date.now();
  const [video, channel, people] = await Promise.all([
    run("select channel_id, live from videos where id = ?", [videoId]),
    run("select name from channels where id = ? and hidden_at is null", [channelId]),
    collaborators(videoId, now),
  ]);
  const v = video.rows[0];
  if (!v || !channel.rows[0]) return { error: "That channel isn't available" };
  if (v.channel_id === channelId) return { error: "This video is already on your channel" };
  if (v.live === "live" || v.live === "upcoming") return { error: "You can invite collaborators after your live stream ends" };
  const before = people.find((p) => p.channel.id === channelId);
  if (before?.state === "active") return { error: `${channel.rows[0].name} is already a collaborator` };
  if (before?.state === "pending") {
    await run("update video_collaborators set analytics = ? where id = ?", [Number(analytics), before.id]);
    return { id: before.id };
  }
  if (people.filter((p) => p.state !== "expired").length >= MAX) return { error: `You can add up to ${MAX} collaborators` };
  const id = newId();
  await batch([
    { sql: "delete from video_collaborators where video_id = ? and channel_id = ?", args: [videoId, channelId] },
    { sql: "insert into video_collaborators (id, video_id, channel_id, analytics, created_at) values (?, ?, ?, ?, ?)", args: [id, videoId, channelId, Number(analytics), now] },
  ]);
  return { id };
}

export async function removeCollaborators(videoId: string, ids: string[]) {
  if (!ids.length) return;
  await run(`delete from video_collaborators where video_id = ? and id in (${placeholders(ids.length)})`, [videoId, ...ids]);
  await indexVideo(videoId);
}

export async function getInvite(id: string, now = Date.now()): Promise<Invite | null> {
  const { rows } = await run(
    `select ${PEOPLE}, v.id video_id, v.title, v.description, v.is_short, v.visibility, v.status, v.updated_at,
       o.id owner_id, o.handle owner_handle, o.name owner_name, o.avatar_id owner_avatar, o.verified owner_verified
     from video_collaborators x join channels c on c.id = x.channel_id join videos v on v.id = x.video_id join channels o on o.id = v.channel_id
     where x.id = ? and o.hidden_at is null`,
    [id],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id,
    state: stateOf(r, now),
    analytics: Boolean(r.analytics),
    channel: toRef(r),
    owner: toRef({ id: r.owner_id, handle: r.owner_handle, name: r.owner_name, avatar_id: r.owner_avatar, verified: r.owner_verified }),
    video: {
      id: r.video_id as string,
      title: r.title as string,
      description: r.description as string,
      thumbnail: thumbnailUrl(r.video_id as string, r.updated_at),
      isShort: Boolean(r.is_short),
      visibility: r.visibility as string,
      ready: r.status === "ready",
    },
  };
}

export async function acceptInvite(id: string, channelId: string): Promise<{ ok: true } | { error: string }> {
  const found = await getInvite(id);
  if (found?.channel.id !== channelId) return { error: "This invitation isn't available" };
  if (found.state === "expired") return { error: "This invitation has expired" };
  if (!found.video.ready) return { error: "This video is still uploading. Try again later." };
  if (found.state === "pending") {
    await run("update video_collaborators set accepted_at = ? where id = ?", [Date.now(), id]);
    await indexVideo(found.video.id);
  }
  return { ok: true };
}

export async function leave(videoId: string, channelId: string) {
  await run("delete from video_collaborators where video_id = ? and channel_id = ?", [videoId, channelId]);
  await indexVideo(videoId);
}

export async function mayPreview(videoId: string, channelId: string) {
  const { rows } = await run("select 1 from video_collaborators where video_id = ? and channel_id = ? and (accepted_at is not null or created_at > ?)", [videoId, channelId, Date.now() - INVITE_MS]);
  return rows.length > 0;
}

export async function analyticsVideo(videoId: string, channelId: string) {
  const { rows } = await run(
    "select v.* from video_collaborators x join videos v on v.id = x.video_id where x.video_id = ? and x.channel_id = ? and x.accepted_at is not null and x.analytics = 1",
    [videoId, channelId],
  );
  return rows[0] ?? null;
}

export async function collabVideos(channelId: string): Promise<CollabVideo[]> {
  const { rows } = await run(
    `select x.id invite_id, x.analytics, v.id video_id, v.title, v.duration, v.is_short, v.visibility, v.views, v.published_at, v.updated_at, c.id, c.handle, c.name, c.avatar_id, c.verified
     from video_collaborators x join videos v on v.id = x.video_id join channels c on c.id = v.channel_id
     where x.channel_id = ? and x.accepted_at is not null and c.hidden_at is null order by x.accepted_at desc`,
    [channelId],
  );
  return rows.map((r) => ({
    id: r.video_id as string,
    invite: r.invite_id as string,
    title: r.title as string,
    thumbnail: thumbnailUrl(r.video_id as string, r.updated_at),
    duration: Number(r.duration),
    isShort: Boolean(r.is_short),
    visibility: r.visibility as string,
    views: Number(r.views),
    publishedAt: r.published_at == null ? null : Number(r.published_at),
    owner: toRef(r),
    analytics: Boolean(r.analytics),
  }));
}
