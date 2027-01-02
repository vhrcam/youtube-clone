"use client";

import Link from "next/link";
import { useState } from "react";
import { formatMetric } from "@/lib/insightTypes";
import Card, { Row } from "../dashboard/Card";
import Steps from "../dashboard/Steps";
import { secondary } from "../styles";

export type Show = { id: string; title: string; image: string | null; thumbnail: string | null; views: number; hours: number };

export default function Shows({ name, more, shows, text }: { name: string; more: string; shows: Show[]; text: string }) {
  const [at, setAt] = useState(0);
  const page = Math.min(at, shows.length - 1);
  const { id, title, image, thumbnail, views, hours } = shows[page];
  return (
    <Card title={`Your ${name}${shows.length > 1 ? "s" : ""}`} end={shows.length > 1 && <Steps at={page} total={shows.length} onChange={setAt} />}>
      <p className="text-sm text-muted">{text}</p>
      <div className="my-4 flex items-center gap-3">
        {(image ?? thumbnail) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={(image ?? thumbnail)!} alt="" className={`h-14 shrink-0 rounded object-cover ${image ? "w-14" : "w-[100px]"}`} />
        )}
        <p className="line-clamp-2 min-w-0 text-sm font-medium">{title}</p>
      </div>
      <dl>
        <Row label="Views" value={formatMetric("views", views)} />
        <Row label="Watch time (hours)" value={formatMetric("hours", hours)} />
      </dl>
      <Link href={`/studio/playlist/${id}/analytics`} className={`${secondary} mt-4`}>
        {more}
      </Link>
    </Card>
  );
}
