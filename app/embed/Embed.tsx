import { Suspense } from "react";
import EmbedPlayer from "@/components/player/EmbedPlayer";
import { getEmbed, getEmbedList } from "@/lib/embed";
import { viewer } from "@/lib/session";

type Query = Promise<Record<string, string | string[] | undefined>>;
type Props = { params?: Promise<{ id: string }>; searchParams: Query };

function originOf(url: string) {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
}

async function Embed({ params, searchParams }: Props) {
  const [given, query, me] = await Promise.all([params, searchParams, viewer()]);
  const text = (key: string) => [query[key] ?? ""].flat().join(",");
  const flag = (key: string) => /^(1|true)$/.test(text(key));
  const time = (key: string) => Math.max(0, Math.floor(Number(text(key)) || 0));
  const list = text("list");
  const extra = text("playlist").split(",").filter(Boolean).slice(0, 200);
  const listed = list ? await getEmbedList(list, text("listType")) : [];
  const own = given && given.id !== "videoseries" ? given.id : "";
  const id = own || listed[0] || extra[0] || "";
  const inList = listed.includes(id);
  const ids = inList ? listed : extra.length ? (extra[0] === id ? extra : [id, ...extra]) : [];
  const page = id || list ? await getEmbed(id, me?.id ?? null) : null;
  const start = time("start");
  const end = time("end");
  if (page && "video" in page) {
    if (start < page.video.duration - 1) page.video.start = start;
    page.video.captionsAlways = flag("cc_load_policy") || Boolean(me?.captionsAlways);
  }

  return (
    <EmbedPlayer
      page={page}
      setup={{
        ids,
        index: Math.max(0, ids.indexOf(id)),
        listId: inList ? list : null,
        autoplay: flag("autoplay"),
        muted: flag("mute"),
        loop: flag("loop"),
        end: end > start ? end : null,
      }}
      controls={query.controls !== "0"}
      keyboard={!flag("disablekb")}
      fullscreen={query.fs !== "0"}
      privacy={flag("privacy")}
      api={flag("enablejsapi") ? { origin: originOf(text("origin")), widget: text("widgetid") } : null}
    />
  );
}

export default function EmbedPage(props: Props) {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <Embed {...props} />
    </Suspense>
  );
}
