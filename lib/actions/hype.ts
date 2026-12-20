"use server";

import { hype } from "../hype";
import { viewer } from "../session";

export async function hypeVideo(videoId: string) {
  const me = await viewer();
  if (!me) return { error: "Sign in to hype this video" };
  return hype(videoId, me.id);
}
