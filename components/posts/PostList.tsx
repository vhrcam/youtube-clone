"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Spinner } from "@/components/comments/Comments";
import type { Post } from "@/lib/posts";
import PostCard, { type PostViewer } from "./PostCard";

type Page = { items: Post[]; next: string | null };

export default function PostList({ first, more, now, me, inCommunity }: { first: Page; more: (cursor: string) => Promise<Page>; now: number; me: PostViewer; inCommunity?: boolean }) {
  const [extra, setExtra] = useState<Page[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const pages = [first, ...extra];
  const posts = [...new Map(pages.flatMap((p) => p.items).map((p) => [p.id, p])).values()];
  const next = pages.at(-1)!.next;
  const load = useEffectEvent(async (cursor: string) => {
    const page = await more(cursor);
    setExtra((old) => [...old, page]);
  });

  useEffect(() => {
    if (!next) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void load(next);
      },
      { rootMargin: "800px" },
    );
    observer.observe(end.current!);
    return () => observer.disconnect();
  }, [next]);

  return (
    <div className="space-y-6">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} now={now} me={me} inCommunity={inCommunity} />
      ))}
      {next && (
        <div ref={end}>
          <Spinner />
        </div>
      )}
    </div>
  );
}
