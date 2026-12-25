import { oembed, oembedXml } from "@/lib/oembed";
import { origin } from "@/lib/origin";

const REASONS: Record<number, string> = { 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found" };

export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const size = (key: string) => Math.max(0, Math.floor(Number(query.get(key)) || 0));
  const cors = { "Access-Control-Allow-Origin": "*" };
  const target = query.get("url");
  const data = target ? await oembed(target, await origin(), size("maxwidth"), size("maxheight")) : 404;
  if (typeof data === "number") return new Response(REASONS[data], { status: data, headers: cors });
  if (query.get("format") === "xml") return new Response(oembedXml(data), { headers: { "Content-Type": "application/xml", ...cors } });
  return Response.json(data, { headers: cors });
}
