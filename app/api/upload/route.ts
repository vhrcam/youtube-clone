import { access, DENIED } from "@/lib/access";
import { createVideo } from "@/lib/videos";

export async function POST(req: Request) {
  const me = await access("edit");
  if (!me) return Response.json({ error: DENIED }, { status: 403 });
  const { fileName } = (await req.json().catch(() => ({}))) as { fileName?: string };
  return Response.json({ id: await createVideo(me.channel.id, String(fileName ?? "Untitled").slice(0, 200), true) });
}
