import { adBreak } from "@/lib/ads";
import { ensureViewerKey } from "@/lib/viewerKey";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("v") ?? "";
  if (!/^[\w-]{11}$/.test(id)) return new Response(null, { status: 400 });
  await ensureViewerKey();
  return Response.json({ ads: await adBreak(id, params.get("slot") === "mid" ? "mid" : "pre") });
}
