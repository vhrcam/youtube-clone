import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, tokenHash } from "./auth";
import { run } from "./db";
import { mediaUrl } from "./media";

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
  channel: ChannelRef | null;
};

export const viewer = cache(async (): Promise<Viewer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const { rows } = await run(
    `select u.id, u.email, u.first_name, u.last_name, u.theme, u.history_paused, u.autoplay, u.captions_always, u.inline_playback,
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
