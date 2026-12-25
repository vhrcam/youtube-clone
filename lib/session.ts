import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountTokens, SESSION_COOKIE, tokenHash } from "./auth";
import { placeholders, run } from "./db";
import { mediaUrl } from "./media";
import type { PremiumPlanId } from "./premium";
import { can, type Role } from "./roles";

export type ChannelRef = { id: string; handle: string; name: string; avatar: string | null; verified: boolean };
export type Access = { channel: ChannelRef; role: Role; ownerId: string };

export type Viewer = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  theme: "device" | "dark" | "light";
  historyPaused: boolean;
  autoplay: boolean;
  captionsAlways: boolean;
  inlinePlayback: boolean;
  premium: boolean;
  premiumPlan: PremiumPlan | null;
  channel: ChannelRef | null;
  role: Role | null;
  ownerId: string;
  studio: Access | null;
};

export type PremiumPlan = PremiumPlanId;

const channelColumns = (table: string) => ["id", "handle", "name", "avatar_id", "verified", "user_id"].map((c) => `${table}.${c} ${table}_${c}`).join(", ");

const toChannel = (r: Record<string, unknown>, table: string): ChannelRef | null =>
  r[`${table}_id`]
    ? {
        id: r[`${table}_id`] as string,
        handle: r[`${table}_handle`] as string,
        name: r[`${table}_name`] as string,
        avatar: mediaUrl(r[`${table}_avatar_id`] as string | null),
        verified: Boolean(r[`${table}_verified`]),
      }
    : null;

export const viewer = cache(async (): Promise<Viewer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const { rows } = await run(
    `select u.id, u.email, u.first_name, u.last_name, u.theme, u.history_paused, u.autoplay, u.captions_always, u.inline_playback,
       case when u.premium_plan is not null and (u.premium_renews = 1 or u.premium_until > strftime('%s', 'now') * 1000) then u.premium_plan end premium_plan,
       ${channelColumns("own")}, ${channelColumns("helped")}, m.role
     from sessions s join users u on u.id = s.user_id left join channels own on own.user_id = u.id
     left join channel_members m on m.channel_id = s.channel_id and m.user_id = u.id and m.accepted_at is not null
     left join channels helped on helped.id = m.channel_id
     where s.id = ? and s.expires_at > strftime('%s', 'now') * 1000`,
    [tokenHash(token)],
  );
  const r = rows[0];
  if (!r) return null;
  const id = r.id as string;
  const firstName = r.first_name as string;
  const lastName = r.last_name as string;
  const [mine, helped] = [toChannel(r, "own"), toChannel(r, "helped")];
  const own: Access | null = mine && { channel: mine, role: "owner", ownerId: id };
  const studio: Access | null = helped ? { channel: helped, role: r.role as Role, ownerId: r.helped_user_id as string } : own;
  const site = can(studio?.role, "edit") ? studio : own;
  return {
    id,
    email: r.email as string,
    firstName,
    lastName,
    name: [firstName, lastName].filter(Boolean).join(" "),
    theme: r.theme as Viewer["theme"],
    historyPaused: Boolean(r.history_paused),
    autoplay: Boolean(r.autoplay),
    captionsAlways: Boolean(r.captions_always),
    inlinePlayback: Boolean(r.inline_playback),
    premium: Boolean(r.premium_plan),
    premiumPlan: (r.premium_plan as PremiumPlan | null) ?? null,
    channel: site?.channel ?? null,
    role: site?.role ?? null,
    ownerId: site?.ownerId ?? id,
    studio,
  };
});

export const currentUser = cache(async (): Promise<Viewer> => {
  const user = await viewer();
  if (!user) redirect("/signin");
  return user;
});

export type AccountChannel = { id: string; name: string; handle: string; avatar: string | null; subscribers: number; role: Role };
export type SignedInAccount = { id: string; name: string; email: string; active: boolean; channels: AccountChannel[] };

export const signedInAccounts = cache(async (): Promise<SignedInAccount[]> => {
  const tokens = await accountTokens();
  if (!tokens.length) return [];
  const active = tokenHash((await cookies()).get(SESSION_COOKIE)?.value ?? "");
  const hashes = tokens.map(tokenHash);
  const { rows } = await run(
    `select s.id hash, u.id, u.email, u.first_name, u.last_name, c.id channel_id, c.name channel_name, c.handle, c.avatar_id, c.subscriber_count,
       case when c.user_id = u.id then 'owner' else m.role end role
     from sessions s join users u on u.id = s.user_id
     left join channel_members m on m.user_id = u.id and m.accepted_at is not null
     left join channels c on c.user_id = u.id or c.id = m.channel_id
     where s.id in (${placeholders(hashes.length)}) and s.expires_at > strftime('%s', 'now') * 1000
     group by s.id, c.id order by c.user_id = u.id desc, c.name collate nocase`,
    hashes,
  );
  const seen = new Set<string>();
  return hashes.flatMap((hash) => {
    const mine = rows.filter((r) => r.hash === hash);
    const r = mine[0];
    if (!r || seen.has(r.id as string)) return [];
    seen.add(r.id as string);
    return {
      id: r.id as string,
      name: [r.first_name, r.last_name].filter(Boolean).join(" "),
      email: r.email as string,
      active: hash === active,
      channels: mine
        .filter((c) => c.channel_id)
        .map((c) => ({
          id: c.channel_id as string,
          name: c.channel_name as string,
          handle: c.handle as string,
          avatar: mediaUrl(c.avatar_id as string | null),
          subscribers: Number(c.subscriber_count),
          role: c.role as Role,
        })),
    };
  });
});
