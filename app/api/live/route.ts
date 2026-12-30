import { access } from "@/lib/access";
import { heardEvent, mutedFor } from "@/lib/blocks";
import { isModerator } from "@/lib/community";
import { run } from "@/lib/db";
import { liveHealth } from "@/lib/ingest";
import { subscribe, untilStop, viewerCount, watch } from "@/lib/live";
import { viewer } from "@/lib/session";
import { streamAccess } from "@/lib/stream";

const encoder = new TextEncoder();

async function find(topic: string, studioId?: string, channelId?: string) {
  const [, kind, id] = /^(live|watch|broadcast|mods):([\w-]{6,40})$/.exec(topic) ?? [];
  if (!id) return null;
  if (kind !== "broadcast" && !(await streamAccess(id, true))) return null;
  const { rows } = await run("select live, status, live_started_at, channel_id from videos where id = ?", [id]);
  const owner = rows[0]?.channel_id as string | undefined;
  if (!owner || (kind === "broadcast" && owner !== studioId) || (kind === "mods" && !(await isModerator(owner, channelId)))) return null;
  return { topic, kind, id, video: rows[0] };
}

export async function GET(req: Request) {
  const [studio, me] = await Promise.all([access("view"), viewer()]);
  const params = new URL(req.url).searchParams;
  const peer = /^[\w-]{8,64}$/.exec(params.get("peer") ?? "")?.[0] ?? crypto.randomUUID();
  const asked = (params.get("topics") ?? "").split(",").slice(0, 12);
  const found = (await Promise.all(asked.map((t) => find(t, studio?.channel.id, me?.channel?.id)))).filter((t) => t !== null);
  if (!found.length) return new Response("No topics", { status: 400 });

  const person = { userId: me?.id ?? null, channelId: me?.channel?.id ?? null };
  let muted = await mutedFor(person);
  const cleanup: (() => void)[] = [];
  const close = () => {
    for (const run of cleanup.splice(0)) run();
  };
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          close();
        }
      };
      const send = (topic: string, event: string, data: unknown, id = 0) => write(`${id ? `id: ${id}\n` : ""}data: ${JSON.stringify({ topic, event, data, id })}\n\n`);
      write("retry: 2000\n\n");
      cleanup.push(
        subscribe(
          found.map((t) => t.topic),
          (topic, event, data, id) => {
            const heard = heardEvent(muted, event, data);
            if (heard !== undefined) send(topic, event, heard, id);
          },
        ),
        subscribe(me ? [`blocks:${me.id}`] : [], async () => {
          muted = await mutedFor(person);
        }),
      );
      for (const { topic, kind, id, video } of found) {
        if (kind === "mods") continue;
        if (kind === "broadcast") send(topic, "health", liveHealth(id));
        else if (kind === "watch") {
          cleanup.push(watch(id, peer));
          void run("update videos set peak_viewers = max(peak_viewers, ?) where id = ? and live = 'live'", [viewerCount(id), id]);
        } else {
          send(topic, "viewers", { count: viewerCount(id) });
          if (video.live === "live") send(topic, "started", { at: Number(video.live_started_at) });
          else if (video.live === "ended") {
            send(topic, "ended", {});
            if (video.status === "ready") send(topic, "replay", { id });
          }
        }
      }
      const ping = setInterval(() => write(": ping\n\n"), 25_000);
      const leave = () => {
        close();
        try {
          controller.close();
        } catch {}
      };
      cleanup.push(() => clearInterval(ping), untilStop(leave));
      if (req.signal.aborted) leave();
      else req.signal.addEventListener("abort", leave);
    },
    cancel: close,
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "close" } });
}
