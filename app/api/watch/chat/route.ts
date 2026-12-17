import { viewer } from "@/lib/session";
import { getVideo } from "@/lib/videos";
import { chatReplay } from "@/lib/watch";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("v") ?? "";
  const video = id ? await getVideo(id, (await viewer())?.id) : null;
  if (!video || video.live !== "ended") return Response.json({ messages: [] }, { status: 404 });
  return Response.json({ messages: await chatReplay(video.id) });
}
