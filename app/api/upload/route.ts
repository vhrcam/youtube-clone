import { access, DENIED } from "@/lib/access";
import { addToPlaylist } from "@/lib/playlists";
import { createVideo } from "@/lib/videos";

export async function POST(req: Request) {
  const me = await access("edit");
  if (!me) return Response.json({ error: DENIED }, { status: 403 });
  const { fileName, playlist } = (await req.json().catch(() => ({}))) as { fileName?: string; playlist?: string };
  const id = await createVideo(me.channel.id, String(fileName ?? "Untitled").slice(0, 200), true);
  if (playlist) await addToPlaylist(me, String(playlist), id);
  return Response.json({ id });
}
