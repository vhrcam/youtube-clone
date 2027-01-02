import "server-only";
import { blockedBetween } from "./blocks";
import { placeholders, run } from "./db";
import { handlesIn } from "./handles";
import { newId } from "./ids";
import { mediaUrl } from "./media";
import { membersToTell } from "./memberships";
import { firstVideo, playlistThumb } from "./playlists";
import { BLOCKED_FOR, thumbnailUrl } from "./videos";

export type NotificationType = "upload" | "members_upload" | "members_first" | "post" | "live" | "comment_reply" | "comment_heart" | "comment_pin" | "comment_mention" | "post_mention" | "video_mention" | "video_comment" | "copyright_notice" | "copyright_removed" | "copyright_restored" | "copyright_blocked" | "copyright_match" | "copyright_message" | "copyright_counter" | "copyright_claim" | "copyright_claim_gone" | "copyright_claim_released" | "copyright_claim_kept" | "copyright_dispute" | "copyright_appeal" | "premiere_upcoming" | "premiere" | "premiere_soon" | "live_soon" | "membership_gift" | "channel_invite" | "family_invite" | "family_joined" | "private_video" | "partner_eligible" | "partner_accepted" | "partner_rejected" | "banner_gone" | "podcast_ready";

const MENTIONS = "notify_mentions and allow_mentions";
const FROM_PEOPLE: NotificationType[] = ["comment_reply", "comment_heart", "comment_pin", "comment_mention", "post_mention", "video_mention", "video_comment", "family_invite"];

export async function notify({
  userId,
  type,
  actorChannelId,
  videoId = null,
  commentId = null,
  postId = null,
  playlistId = null,
  inviteId = null,
  members = false,
  at = Date.now(),
}: {
  userId: string;
  type: NotificationType;
  actorChannelId: string | null;
  videoId?: string | null;
  commentId?: string | null;
  postId?: string | null;
  playlistId?: string | null;
  inviteId?: string | null;
  members?: boolean;
  at?: number;
}) {
  if (actorChannelId) {
    const { rows } = await run("select user_id from channels where id = ?", [actorChannelId]);
    if (rows[0]?.user_id === userId) return;
  }
  const settings: Partial<Record<NotificationType, string>> = { upload: "notify_subscriptions", post: "notify_subscriptions", live: "notify_subscriptions", premiere: "notify_subscriptions", premiere_upcoming: "notify_subscriptions", comment_reply: "notify_replies", comment_heart: "notify_comment_activity", comment_pin: "notify_comment_activity", comment_mention: MENTIONS, post_mention: MENTIONS, video_mention: MENTIONS, video_comment: "notify_channel_activity" };
  const setting = members ? "notify_members" : settings[type];
  if (setting) {
    const { rows: prefs } = await run(`select ${setting} on_ from users where id = ?`, [userId]);
    if (prefs[0] && !prefs[0].on_) return;
  }
  if (actorChannelId && FROM_PEOPLE.includes(type) && (await blockedBetween(userId, actorChannelId))) return;
  await run(
    "insert into notifications (id, user_id, type, actor_channel_id, video_id, comment_id, post_id, playlist_id, invite_id, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [newId(), userId, type, actorChannelId, videoId, commentId, postId, playlistId, inviteId, at],
  );
}

const DAILY = 3;

export async function notifySubscribers(videoId: string) {
  const { rows } = await run(`select v.channel_id, v.title, v.description, v.premiere_at, v.public_at, v.visibility, v.member_levels, v.is_short, v.notify_subscribers from videos v where v.id = ? and ${BLOCKED_FOR} is null`, [videoId]);
  const channelId = rows[0]?.channel_id as string | undefined;
  if (!channelId) return;
  if (rows[0].visibility === "public") {
    const handles = handlesIn(`${rows[0].title} ${rows[0].description}`);
    const named = handles.length ? await run(`select user_id from channels where handle in (${placeholders(handles.length)})`, handles) : null;
    for (const r of named?.rows ?? []) await notify({ userId: r.user_id as string, type: "video_mention", actorChannelId: channelId, videoId });
  }
  if (rows[0].notify_subscribers === 0) return;
  const { rows: sent } = await run("select count(distinct video_id) n from notifications where actor_channel_id = ? and type in ('upload', 'premiere_upcoming', 'members_upload', 'members_first') and created_at > ?", [channelId, Date.now() - 86_400_000]);
  if (Number(sent[0].n) >= DAILY) return;
  if (rows[0].visibility === "members") {
    if (rows[0].is_short) return;
    const type = rows[0].public_at == null ? "members_upload" : "members_first";
    for (const userId of await membersToTell(channelId, rows[0].member_levels)) await notify({ userId, type, actorChannelId: channelId, videoId, members: true });
    return;
  }
  const type = Number(rows[0].premiere_at ?? 0) > Date.now() ? "premiere_upcoming" : "upload";
  const subs = await run("select user_id from subscriptions where channel_id = ? and notify != 'none'", [channelId]);
  for (const s of subs.rows) await notify({ userId: s.user_id as string, type, actorChannelId: channelId, videoId });
}

export type NotificationItem = {
  id: string;
  type: NotificationType;
  createdAt: number;
  read: boolean;
  actor: { name: string; handle: string; avatar: string | null } | null;
  video: { id: string; title: string; thumbnail: string; isShort: boolean } | null;
  comment: { id: string; text: string } | null;
  post: { id: string; text: string; image: string | null } | null;
  course: { id: string; thumbnail: string | null } | null;
  inviteId: string | null;
};

export async function unseenCount(userId: string) {
  const { rows } = await run("select count(*) n from notifications where user_id = ? and seen_at is null", [userId]);
  return Number(rows[0]?.n ?? 0);
}

export async function listNotifications(userId: string, limit = 30): Promise<NotificationItem[]> {
  const { rows } = await run(
    `select n.id, n.type, n.created_at, n.read_at, n.invite_id, n.playlist_id, ${firstVideo("n.playlist_id")} first, c.name actor_name, c.handle actor_handle, c.avatar_id actor_avatar,
       v.id video_id, v.title video_title, v.updated_at video_updated, v.is_short video_short, m.id comment_id, m.text comment_text,
       p.id post_id, p.text post_text, p.image_id post_image
     from notifications n left join channels c on c.id = n.actor_channel_id left join videos v on v.id = n.video_id
     left join comments m on m.id = n.comment_id left join posts p on p.id = n.post_id
     where n.user_id = ? order by n.created_at desc limit ?`,
    [userId, limit],
  );
  return rows.map((r) => ({
    id: r.id as string,
    type: r.type as NotificationType,
    createdAt: Number(r.created_at),
    read: r.read_at != null,
    actor: r.actor_handle ? { name: r.actor_name as string, handle: r.actor_handle as string, avatar: mediaUrl(r.actor_avatar as string | null) } : null,
    video: r.video_id ? { id: r.video_id as string, title: r.video_title as string, thumbnail: thumbnailUrl(r.video_id as string, r.video_updated, "mqdefault"), isShort: Boolean(r.video_short) } : null,
    comment: r.comment_id ? { id: r.comment_id as string, text: r.comment_text as string } : null,
    post: r.post_id ? { id: r.post_id as string, text: r.post_text as string, image: mediaUrl(r.post_image as string | null) } : null,
    course: r.playlist_id ? { id: r.playlist_id as string, thumbnail: playlistThumb(r.first) } : null,
    inviteId: (r.invite_id as string | null) ?? null,
  }));
}
