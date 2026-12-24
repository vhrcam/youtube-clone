"use server";

import { getEmbed, getEmbedList } from "../embed";
import { viewer } from "../session";

export async function embedVideo(id: string) {
  return getEmbed(String(id), (await viewer())?.id ?? null);
}

export async function embedList(list: string, type: string) {
  return getEmbedList(String(list), String(type));
}
