import { viewer } from "@/lib/session";
import { takeout } from "@/lib/yourdata";

export async function GET() {
  const me = await viewer();
  if (!me) return Response.json({ error: "Sign in to download your data" }, { status: 401 });
  const data = await takeout(me.id);
  const day = new Date().toLocaleDateString("en-CA");
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="youtube-data-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
