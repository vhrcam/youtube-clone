"use server";

import { refresh } from "next/cache";
import { access, DENIED } from "../access";
import { submitFeed } from "../podcasts";

export async function submitPodcastFeed(raw: string): Promise<{ error: string } | { title: string; episodes: number }> {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { error: "Enter a valid RSS feed URL" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { error: "Enter a valid RSS feed URL" };
  const result = await submitFeed(me.channel.id, me.ownerId, url.toString());
  if (!("error" in result)) refresh();
  return result;
}
