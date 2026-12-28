import { Suspense } from "react";
import FormatPlaylists from "@/components/channel/FormatPlaylists";

async function Content({ params }: PageProps<"/[handle]/podcasts">) {
  return <FormatPlaylists handle={(await params).handle} format="podcast" />;
}

export default function ChannelPodcasts(props: PageProps<"/[handle]/podcasts">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
