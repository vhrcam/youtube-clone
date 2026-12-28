import { studioVideo } from "@/lib/studio";
import { trackBox } from "@/lib/tracking";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const video = await studioVideo(params.get("id") ?? "", "view");
  const numbers = (params.get("box") ?? "").split(",").map(Number);
  if (!video || numbers.length !== 7 || numbers.some((n) => !(n >= 0))) return new Response("Not found", { status: 404 });
  const [x, y, w, h, at, start, end] = numbers;
  const moves = await trackBox(video.id as string, Number(video.width) / Number(video.height), { box: [x, y, w, h], at, start, end });
  return Response.json(moves, { headers: { "Cache-Control": "private, max-age=3600" } });
}
