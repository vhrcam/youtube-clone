import FormatPlaylists from "@/components/channel/FormatPlaylists";
import PageSuspense from "@/components/PageSuspense";

async function Content({ params }: PageProps<"/[handle]/podcasts">) {
  return <FormatPlaylists handle={(await params).handle} format="podcast" />;
}

export default function ChannelPodcasts(props: PageProps<"/[handle]/podcasts">) {
  return (
    <PageSuspense>
      <Content {...props} />
    </PageSuspense>
  );
}
