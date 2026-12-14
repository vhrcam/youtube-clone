import "server-only";
import { cache } from "react";
import { getChannelByHandle } from "@/lib/channels";

export const channelFromParam = cache(async (raw: string) => {
  const handle = decodeURIComponent(raw);
  return handle.startsWith("@") ? getChannelByHandle(handle.slice(1)) : null;
});
