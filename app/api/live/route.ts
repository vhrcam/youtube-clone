import { run } from "@/lib/db";
import { hostConnected, hostDisconnected, subscribe } from "@/lib/live";
import { abandonStream } from "@/lib/livestream";
import { viewer } from "@/lib/session";

const encoder = new TextEncoder();

async function allowed(topic: string, userId: string | null) {
  const [kind, id] = topic.split(":");
  if (!id || !/^[\w-]{6,40}$/.test(id)) return false;
  if (kind === "peer") return true;
  const { rows } = await run("select v.visibility, c.user_id from videos v join channels c on c.id = v.channel_id where v.id = ?", [id]);
  const r = rows[0];
  if (!r) return false;
  if (kind === "broadcast") return r.user_id === userId;
  if (kind === "live") return r.visibility !== "private" || r.user_id === userId;
  return false;
}

export async function GET(req: Request) {
  const me = await viewer();
  const requested = (new URL(req.url).searchParams.get("topics") ?? "").split(",").filter(Boolean).slice(0, 5);
  const topics: string[] = [];
  for (const t of requested) if (await allowed(t, me?.id ?? null)) topics.push(t);
  if (!topics.length) return new Response("No topics", { status: 400 });

  let off = () => {};
  let ping: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          off();
        }
      };
      off = subscribe(topics, send);
      const hosting = topics.filter((t) => t.startsWith("broadcast:")).map((t) => t.slice(10));
      for (const id of hosting) hostConnected(id);
      req.signal.addEventListener("abort", () => {
        for (const id of hosting) hostDisconnected(id, () => abandonStream(id).catch(() => {}));
      });
      send("ready", { topics });
      ping = setInterval(() => send("ping", Date.now()), 25_000);
      req.signal.addEventListener("abort", () => {
        off();
        clearInterval(ping);
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      off();
      clearInterval(ping);
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
