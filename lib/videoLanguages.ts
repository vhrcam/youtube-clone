import "server-only";
import { run } from "./db";
import { newLanguage, type VideoLanguage } from "./languages";
import { thumbnailUrl } from "./videos";

export type LanguageVideo = {
  id: string;
  title: string;
  thumbnail: string;
  duration: number;
  isShort: boolean;
  ready: boolean;
  language: string | null;
  own: VideoLanguage | null;
  translations: VideoLanguage[];
};

export async function languageVideos(channelId: string, videoId: string | null = null): Promise<LanguageVideo[]> {
  const mine = "v.channel_id = ?1 and case when ?2 is null then v.status = 'ready' else v.id = ?2 end";
  const all = (table: string) => run(`select x.* from ${table} x join videos v on v.id = x.video_id where ${mine}`, [channelId, videoId]);
  const [videos, texts, captions, drafts] = await Promise.all([
    run(`select v.* from videos v where ${mine} order by v.created_at desc`, [channelId, videoId]),
    all("video_languages"),
    all("captions"),
    all("caption_drafts"),
  ]);
  const textsOf = Map.groupBy(texts.rows, (r) => r.video_id as string);
  const captionsOf = Map.groupBy(captions.rows, (r) => r.video_id as string);
  const draftsOf = Map.groupBy(drafts.rows, (r) => r.video_id as string);
  return videos.rows.map((v) => {
    const id = v.id as string;
    const thumbnail = thumbnailUrl(id, v.updated_at, videoId ? "hq720" : "mqdefault");
    const found = new Map<string, VideoLanguage>();
    const at = (lang: string, modified: unknown) => {
      const entry = found.get(lang) ?? newLanguage(lang);
      entry.modified = Math.max(entry.modified, Number(modified));
      found.set(lang, entry);
      return entry;
    };
    if (v.language) Object.assign(at(v.language as string, v.published_at ?? v.created_at), { title: v.title, description: v.description });
    for (const r of textsOf.get(id) ?? []) {
      Object.assign(at(r.lang as string, r.updated_at), {
        title: r.title,
        description: r.description,
        thumbnail: r.thumb && `${thumbnail}&lang=${r.lang}`,
        audio: r.audio,
        autoDub: Boolean(r.audio_auto),
      });
    }
    for (const r of draftsOf.get(id) ?? []) at(r.lang as string, r.updated_at).subtitles = "draft";
    for (const r of captionsOf.get(id) ?? []) {
      const entry = at((r.lang as string).replace(/^a\./, ""), r.created_at);
      if (!r.auto) entry.subtitles = "published";
      else entry.subtitles ??= "automatic";
    }
    const { [v.language as string]: own = null, ...rest } = Object.fromEntries(found);
    return {
      id,
      title: v.title as string,
      thumbnail,
      duration: Number(v.duration),
      isShort: Boolean(v.is_short),
      ready: v.status === "ready",
      language: v.language as string | null,
      own,
      translations: Object.values(rest).sort((a, b) => a.name.localeCompare(b.name)),
    };
  });
}
