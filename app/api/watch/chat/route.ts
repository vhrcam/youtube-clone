import { heard, mutedFor } from "@/lib/blocks";
import { qnaReplay } from "@/lib/qna";
import { viewer } from "@/lib/session";
import { getVideo } from "@/lib/videos";
import { chatReplay } from "@/lib/watch";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("v") ?? "";
  const me = await viewer();
  const video = id ? await getVideo(id, me?.id) : null;
  const premiered = video?.premiereAt != null && Date.now() >= video.premiereAt + video.duration * 1000;
  if (!video || video.locked || (video.live !== "ended" && !premiered)) return Response.json({ messages: [] }, { status: 404 });
  const [messages, qna, muted] = await Promise.all([chatReplay(video.id), qnaReplay(video.id), mutedFor({ userId: me?.id ?? null, channelId: me?.channel?.id ?? null })]);
  return Response.json({ messages: heard(muted, messages), qna: qna.map((session) => ({ ...session, questions: heard(muted, session.questions) })) });
}
