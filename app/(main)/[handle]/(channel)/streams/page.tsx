import { Suspense } from "react";
import ChannelGrid from "@/components/channel/ChannelGrid";

async function Content({ params, searchParams }: PageProps<"/[handle]/streams">) {
  const [{ handle }, { sort }] = await Promise.all([params, searchParams]);
  return <ChannelGrid handle={handle} sortParam={sort} kind="live" />;
}

export default function ChannelStreams(props: PageProps<"/[handle]/streams">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
