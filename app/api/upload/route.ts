import { access, DENIED } from "@/lib/access";
import { run } from "@/lib/db";
import { standing } from "@/lib/features";
import { addToPlaylist } from "@/lib/playlists";
import { createVideo } from "@/lib/videos";

const DAY = 86_400_000;
const DAILY = { standard: 10, intermediate: 10, advanced: 100 };

export async function POST(req: Request) {
  const me = await access("edit");
  if (!me) return Response.json({ error: DENIED }, { status: 403 });
  const [{ level }, { rows }] = await Promise.all([
    standing(me.channel.id),
    run("select count(*) n from videos where channel_id = ? and live is null and created_at > ?", [me.channel.id, Date.now() - DAY]),
  ]);
  if (Number(rows[0].n) >= DAILY[level]) return Response.json({ error: "Daily upload limit reached. You can upload more videos in 24 hours." }, { status: 429 });
  const { fileName, playlist } = (await req.json().catch(() => ({}))) as { fileName?: string; playlist?: string };
  const id = await createVideo(me.channel.id, String(fileName ?? "Untitled").slice(0, 200), true);
  if (playlist) await addToPlaylist(me, String(playlist), id);
  return Response.json({ id });
}
