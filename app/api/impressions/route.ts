import { countImpressions, SURFACES } from "@/lib/impressions";
import { viewer } from "@/lib/session";
import { ensureViewerKey } from "@/lib/viewerKey";

type Item = { id: string; ab?: string };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { source?: string; items?: Item[] } | null;
  if (!body?.source || !SURFACES.includes(body.source) || !Array.isArray(body.items)) return new Response(null, { status: 400 });
  const items = body.items.filter((i) => typeof i?.id === "string" && (i.ab === undefined || typeof i.ab === "string")).slice(0, 100);
  await ensureViewerKey();
  if (items.length) await countImpressions(items, body.source, (await viewer())?.id ?? null);
  return new Response(null, { status: 204 });
}
