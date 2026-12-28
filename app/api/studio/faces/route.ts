import { findFaces } from "@/lib/faces";
import { studioVideo } from "@/lib/studio";

export async function GET(req: Request) {
  const video = await studioVideo(new URL(req.url).searchParams.get("id") ?? "", "edit");
  if (!video || video.status !== "ready") return new Response("Not found", { status: 404 });
  return Response.json(await findFaces(video.id as string, Number(video.width) / Number(video.height), Number(video.duration)));
}
