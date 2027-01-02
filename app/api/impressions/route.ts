import { countElement, countImpressions, countPostImpressions, SURFACES } from "@/lib/impressions";
import { viewer } from "@/lib/session";
import { ensureViewerKey } from "@/lib/viewerKey";

type Item = { id: string; ab?: string };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { source?: string; items?: Item[]; posts?: string[]; video?: string; element?: string; clicked?: boolean } | null;
  if (typeof body?.video === "string" && typeof body.element === "string") {
    await countElement(body.video, body.element, body.clicked === true);
    return new Response(null, { status: 204 });
  }
  if (Array.isArray(body?.posts)) {
    await countPostImpressions(body.posts.filter((id) => typeof id === "string").slice(0, 100));
    return new Response(null, { status: 204 });
  }
  if (!body?.source || !SURFACES.includes(body.source) || !Array.isArray(body.items)) return new Response(null, { status: 400 });
  const items = body.items.filter((i) => typeof i?.id === "string" && (i.ab === undefined || typeof i.ab === "string")).slice(0, 100);
  await ensureViewerKey();
  if (items.length) await countImpressions(items, body.source, (await viewer())?.id ?? null);
  return new Response(null, { status: 204 });
}
