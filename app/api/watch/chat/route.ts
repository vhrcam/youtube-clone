import { viewer } from "@/lib/session";
import { getVideo } from "@/lib/videos";
import { chatReplay } from "@/lib/watch";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("v") ?? "";
  const video = id ? await getVideo(id, (await viewer())?.id) : null;
  const premiered = video?.premiereAt != null && Date.now() >= video.premiereAt + video.duration * 1000;
  if (!video || video.locked || (video.live !== "ended" && !premiered)) return Response.json({ messages: [] }, { status: 404 });
  return Response.json({ messages: await chatReplay(video.id) });
}
