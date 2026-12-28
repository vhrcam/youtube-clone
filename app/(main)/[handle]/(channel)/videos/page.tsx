import { Suspense } from "react";
import ChannelGrid from "@/components/channel/ChannelGrid";

async function Content({ params, searchParams }: PageProps<"/[handle]/videos">) {
  const [{ handle }, { sort }] = await Promise.all([params, searchParams]);
  return <ChannelGrid handle={handle} sortParam={sort} kind="videos" />;
}

export default function ChannelVideos(props: PageProps<"/[handle]/videos">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
