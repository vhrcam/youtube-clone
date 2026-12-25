import "server-only";
import { cache } from "react";
import { channelsOf } from "@/lib/access";
import { getChannelByHandle } from "@/lib/channels";
import { viewer } from "@/lib/session";

export const channelFromParam = cache(async (raw: string) => {
  const handle = decodeURIComponent(raw);
  const channel = handle.startsWith("@") ? await getChannelByHandle(handle.slice(1)) : null;
  if (!channel?.hidden) return channel;
  return (await channelsOf((await viewer())?.id)).has(channel.id) ? channel : null;
});
