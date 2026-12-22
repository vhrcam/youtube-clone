import { shortsAd } from "@/lib/ads";
import { ensureViewerKey } from "@/lib/viewerKey";

export async function GET() {
  await ensureViewerKey();
  return Response.json({ ad: await shortsAd() });
}
