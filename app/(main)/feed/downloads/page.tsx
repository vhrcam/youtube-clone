import type { Metadata } from "next";
import { Suspense } from "react";
import DownloadsView from "@/components/watch/DownloadsView";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Downloads" };

async function Downloads() {
  const me = await viewer();
  const now = await requestTime();
  return <DownloadsView user={me?.id ?? null} premium={Boolean(me?.premium)} now={now} />;
}

export default function DownloadsPage() {
  return (
    <Suspense>
      <Downloads />
    </Suspense>
  );
}
