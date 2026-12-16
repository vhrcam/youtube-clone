import { viewer } from "@/lib/session";
import { channelSettings } from "@/lib/studio";
import { createVideo } from "@/lib/videos";

export async function POST(req: Request) {
  const me = await viewer();
  if (!me) return Response.json({ error: "Sign in to upload" }, { status: 401 });
  if (!me.channel) return Response.json({ error: "Create a channel to upload" }, { status: 403 });
  const { fileName } = (await req.json().catch(() => ({}))) as { fileName?: string };
  const id = await createVideo(me.channel.id, String(fileName ?? "Untitled").slice(0, 200));
  return Response.json({ id, defaults: (await channelSettings(me.channel.id)).uploadDefaults });
}
