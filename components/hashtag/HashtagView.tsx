import Link from "next/link";
import VideoCard, { ShortsCard } from "@/components/video/VideoCard";
import { formatCount } from "@/lib/format";
import { hashtagVideos } from "@/lib/hashtags";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

const plural = (n: number, word: string) => `${n === 1 ? "1" : formatCount(n)} ${word}${n === 1 ? "" : "s"}`;

export default async function HashtagView({ raw, shorts }: { raw: string; shorts: boolean }) {
  const [me, now] = await Promise.all([viewer(), requestTime()]);
  const { tag, videos, videoCount, channelCount } = await hashtagVideos(decodeURIComponent(raw), me?.id ?? null, shorts);
  const signedIn = Boolean(me);
  const base = `/hashtag/${encodeURIComponent(tag)}`;
  return (
    <div className="px-6 pb-10">
      <header className="mx-auto max-w-[1284px] pt-6">
        <h1 className="text-4xl leading-[50px] font-bold">#{tag}</h1>
        <p className="mt-1 text-sm leading-5 text-muted">
          {plural(videoCount, "video")} • {plural(channelCount, "channel")}
        </p>
        <nav className="mt-4 flex gap-6 border-b border-divider">
          {[
            ["All", base, !shorts],
            ["Shorts", `${base}/shorts`, shorts],
          ].map(([label, href, active]) => (
            <Link
              key={label as string}
              href={href as string}
              className={`flex h-12 items-center border-b-2 text-base font-medium ${active ? "border-text text-text" : "border-transparent text-muted hover:border-muted"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>
      {videos.length ? (
        <div className={`mx-auto mt-6 grid max-w-[1284px] gap-x-4 ${shorts ? "grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-y-8" : "grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-y-10"}`}>
          {videos.map((v) => (shorts ? <ShortsCard key={v.id} video={v} signedIn={signedIn} /> : <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} />))}
        </div>
      ) : (
        <p className="py-20 text-center text-base text-muted">No {shorts ? "Shorts" : "videos"} with #{tag} yet.</p>
      )}
    </div>
  );
}
