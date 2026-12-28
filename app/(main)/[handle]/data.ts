import "server-only";
import { cache } from "react";
import { channelsOf } from "@/lib/access";
import { type Channel, channelCounts, getChannelByHandle } from "@/lib/channels";
import { membershipsOpen } from "@/lib/memberships";
import { viewer } from "@/lib/session";
import { localizeChannels } from "@/lib/translations";

export const COLUMN = "mx-auto w-full max-[791px]:px-4 min-[792px]:w-[min(1284px,round(down,100%-48px,214px))]";

export const channelFromParam = cache(async (raw: string) => {
  const handle = decodeURIComponent(raw);
  const channel = handle.startsWith("@") ? await getChannelByHandle(handle.slice(1)) : null;
  if (!channel || (channel.hidden && !(await channelsOf((await viewer())?.id)).has(channel.id))) return null;
  return (await localizeChannels([channel]))[0];
});

export async function channelTabs(channel: Channel, own: boolean) {
  const [counts, open] = await Promise.all([channelCounts(channel.id), membershipsOpen(channel.id)]);
  const tabs: [label: string, path: string, shown: unknown][] = [
    ["Home", "", !channel.homeOff],
    ["Videos", "/videos", counts.videos],
    ["Shorts", "/shorts", counts.shorts],
    ["Live", "/streams", counts.live],
    ["Podcasts", "/podcasts", counts.podcasts],
    ["Courses", "/courses", counts.courses],
    ["Playlists", "/playlists", counts.playlists],
    ["Posts", "/posts", counts.posts || own],
    ["Store", "/store", counts.products],
    ["Membership", "/membership", open],
  ];
  return tabs.filter(([, , shown]) => shown).map(([label, path]) => ({ label, path }));
}
