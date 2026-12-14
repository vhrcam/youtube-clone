import { suggestions } from "@/lib/search";
import { viewer } from "@/lib/session";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const me = await viewer();
  return Response.json(await suggestions(q.slice(0, 100), me?.id ?? null));
}
