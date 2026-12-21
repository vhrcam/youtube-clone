import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountTokens, SESSION_COOKIE, tokenHash } from "./auth";
import { run } from "./db";
import { mediaUrl } from "./media";
import type { PremiumPlanId } from "./premium";

export type ChannelRef = { id: string; handle: string; name: string; avatar: string | null; verified: boolean };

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
};

export type PremiumPlan = PremiumPlanId;

export const viewer = cache(async (): Promise<Viewer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const { rows } = await run(
    `select u.id, u.email, u.first_name, u.last_name, u.theme, u.history_paused, u.autoplay, u.captions_always, u.inline_playback,
       case when u.premium_plan is not null and (u.premium_renews = 1 or u.premium_until > strftime('%s', 'now') * 1000) then u.premium_plan end premium_plan,
       c.id channel_id, c.handle, c.name channel_name, c.avatar_id, c.verified
     from sessions s join users u on u.id = s.user_id left join channels c on c.user_id = u.id
     where s.id = ? and s.expires_at > strftime('%s', 'now') * 1000`,
    [tokenHash(token)],
  );
  const r = rows[0];
  if (!r) return null;
  const firstName = r.first_name as string;
  const lastName = r.last_name as string;
  return {
    id: r.id as string,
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
    channel: r.channel_id
      ? {
          id: r.channel_id as string,
          handle: r.handle as string,
          name: r.channel_name as string,
          avatar: mediaUrl(r.avatar_id as string | null),
          verified: Boolean(r.verified),
        }
      : null,
  };
});

export const currentUser = cache(async (): Promise<Viewer> => {
  const user = await viewer();
  if (!user) redirect("/signin");
  return user;
});

export type SignedInAccount = { id: string; name: string; email: string; avatar: string | null; handle: string | null; subscribers: number; active: boolean };

export const signedInAccounts = cache(async (): Promise<SignedInAccount[]> => {
  const tokens = await accountTokens();
  if (!tokens.length) return [];
  const active = tokenHash((await cookies()).get(SESSION_COOKIE)?.value ?? "");
  const hashes = tokens.map(tokenHash);
  const { rows } = await run(
    `select s.id hash, u.id, u.email, u.first_name, u.last_name, c.name channel_name, c.handle, c.avatar_id, c.subscriber_count
     from sessions s join users u on u.id = s.user_id left join channels c on c.user_id = u.id
     where s.id in (${hashes.map(() => "?").join(", ")}) and s.expires_at > strftime('%s', 'now') * 1000`,
    hashes,
  );
  const seen = new Set<string>();
  return hashes.flatMap((hash) => {
    const r = rows.find((row) => row.hash === hash);
    if (!r || seen.has(r.id as string)) return [];
    seen.add(r.id as string);
    return {
      id: r.id as string,
      name: (r.channel_name as string | null) ?? [r.first_name, r.last_name].filter(Boolean).join(" "),
      email: r.email as string,
      avatar: mediaUrl(r.avatar_id as string | null),
      handle: (r.handle as string | null) ?? null,
      subscribers: Number(r.subscriber_count ?? 0),
      active: hash === active,
    };
  });
});
