import "server-only";
import { cache } from "react";
import { channelsOf } from "@/lib/access";
import { getChannelByHandle } from "@/lib/channels";
import { viewer } from "@/lib/session";

export const COLUMN = "mx-auto w-full max-[791px]:px-4 min-[792px]:w-[min(1284px,round(down,100%-48px,214px))]";

export const channelFromParam = cache(async (raw: string) => {
  const handle = decodeURIComponent(raw);
  const channel = handle.startsWith("@") ? await getChannelByHandle(handle.slice(1)) : null;
  if (!channel?.hidden) return channel;
  return (await channelsOf((await viewer())?.id)).has(channel.id) ? channel : null;
});
