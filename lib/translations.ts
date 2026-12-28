import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { run } from "./db";
import { isDisplayLanguage, LANGUAGE_COOKIE } from "./displayLanguages";
import { pickLanguage } from "./languages";
import { viewer } from "./session";

export const preferredLanguages = cache(async (): Promise<string[]> => {
  const me = await viewer();
  const { rows } = me ? await run("select languages from users where id = ?", [me.id]) : { rows: [] };
  const saved = rows[0]?.languages ? (JSON.parse(rows[0].languages as string) as string[]) : [];
  if (saved.length) return saved;
  const shown = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  return [isDisplayLanguage(shown) ? shown.replace("iw", "he") : "en"];
});

type Translation = { lang: string; title: string | null; description: string | null; thumb: string | null };

export async function translations(videoIds: string[]) {
  const preferred = await preferredLanguages();
  const { rows } = await run(
    `select l.video_id, l.lang, l.title, l.description, l.thumb, v.language from video_languages l join videos v on v.id = l.video_id
     where l.video_id in (select value from json_each(?)) and (l.title is not null or l.thumb is not null)`,
    [JSON.stringify(videoIds)],
  );
  const found = new Map<string, Translation>();
  for (const [id, own] of Map.groupBy(rows, (r) => r.video_id as string)) {
    const lang = pickLanguage(own[0].language as string | null, own.map((r) => r.lang as string), preferred);
    const row = own.find((r) => r.lang === lang);
    if (row) found.set(id, { lang: row.lang as string, title: row.title as string | null, description: row.description as string | null, thumb: row.thumb as string | null });
  }
  return found;
}

export async function translatedThumb(videoId: string, lang: string | null) {
  if (!lang) return null;
  const { rows } = await run("select thumb from video_languages where video_id = ? and lang = ?", [videoId, lang]);
  return (rows[0]?.thumb ?? null) as string | null;
}
