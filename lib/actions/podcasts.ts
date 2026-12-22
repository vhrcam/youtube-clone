"use server";

import { refresh } from "next/cache";
import { submitFeed } from "../podcasts";
import { viewer } from "../session";

export async function submitPodcastFeed(raw: string): Promise<{ error: string } | { title: string; episodes: number }> {
  const me = await viewer();
  if (!me?.channel) return { error: "Create a channel to add a podcast" };
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { error: "Enter a valid RSS feed URL" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { error: "Enter a valid RSS feed URL" };
  const result = await submitFeed(me.channel.id, me.id, url.toString());
  if (!("error" in result)) refresh();
  return result;
}
