import "server-only";
import { run } from "./db";
import { DEFAULT_SECTIONS, type HomeSection } from "./homeSections";

export async function homeLayout(channelId: string) {
  const { rows } = await run("select trailer_id, featured_id, sections from channels where id = ?", [channelId]);
  const r = rows[0];
  return {
    trailer: (r?.trailer_id as string | null) ?? null,
    featured: (r?.featured_id as string | null) ?? null,
    sections: r?.sections ? (JSON.parse(r.sections as string) as HomeSection[]) : DEFAULT_SECTIONS,
  };
}
