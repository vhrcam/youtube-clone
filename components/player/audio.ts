import type Hls from "hls.js";
import { keep, stored } from "./store";

export type AudioLanguage = { lang: string; name: string };

const base = (lang = "") => lang.replace(/^a\./, "").split("-")[0];

export function openAudio(hls: Hls, preferred?: string | null): AudioLanguage[] {
  const tracks = hls.allAudioTracks;
  const find = (lang?: string | null) => (lang ? (tracks.find((t) => t.lang === lang) ?? tracks.find((t) => base(t.lang) === base(lang))) : undefined);
  const first = find(stored<string | null>("player-audio", null)) ?? find(preferred);
  if (first) hls.setAudioOption(first);
  return tracks.map(({ lang = "", name }) => ({ lang, name })).sort((a, b) => a.name.localeCompare(b.name));
}

export function firstCaption<C extends { lang: string; auto: boolean }>(captions: C[], auto: boolean) {
  const own = captions.filter((c) => base(c.lang) === base(document.documentElement.lang));
  return [...own, ...captions].find((c) => !c.auto) ?? (auto ? (own[0] ?? captions[0]) : undefined);
}

export function chooseAudio(hls: Hls | null, lang: string) {
  hls?.setAudioOption(hls.audioTracks.find((t) => t.lang === lang));
  keep("player-audio", lang);
}
