import type Hls from "hls.js";
import { keep, stored } from "./store";

export type AudioLanguage = { lang: string; name: string };

const base = (lang = "") => lang.split("-")[0];

export function openAudio(hls: Hls, preferred?: string | null): AudioLanguage[] {
  const tracks = hls.allAudioTracks;
  const find = (lang?: string | null) => (lang ? (tracks.find((t) => t.lang === lang) ?? tracks.find((t) => base(t.lang) === base(lang))) : undefined);
  const first = find(stored<string | null>("player-audio", null)) ?? find(preferred);
  if (first) hls.setAudioOption(first);
  return tracks.map(({ lang = "", name }) => ({ lang, name })).sort((a, b) => a.name.localeCompare(b.name));
}

export function chooseAudio(hls: Hls | null, lang: string) {
  hls?.setAudioOption(hls.audioTracks.find((t) => t.lang === lang));
  keep("player-audio", lang);
}
