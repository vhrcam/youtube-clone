import type { AdEvent } from "@/lib/adTypes";
import { trackAd } from "@/lib/ads";
import { ensureViewerKey } from "@/lib/viewerKey";

const EVENTS: AdEvent[] = ["impression", "view", "skip", "click", "complete"];

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.id !== "string" || !EVENTS.includes(body.event)) return new Response(null, { status: 400 });
  await ensureViewerKey();
  await trackAd(body.id, body.event, Number(body.seconds) || 0);
  return new Response(null, { status: 204 });
}
