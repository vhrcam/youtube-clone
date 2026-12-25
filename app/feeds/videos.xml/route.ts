import { channelFeed, playlistFeed } from "@/lib/feeds";
import { origin } from "@/lib/origin";

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const channel = query.get("channel_id");
  const playlist = query.get("playlist_id");
  if (!channel && !playlist) return new Response("Bad Request", { status: 400 });
  const base = await origin();
  const xml = channel ? await channelFeed(base, channel) : await playlistFeed(base, playlist!);
  if (!xml) return new Response("Not Found", { status: 404 });
  return new Response(xml, { headers: { "Content-Type": "text/xml; charset=UTF-8", "Cache-Control": "public, max-age=900" } });
}
