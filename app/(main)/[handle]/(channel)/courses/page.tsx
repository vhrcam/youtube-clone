import FormatPlaylists from "@/components/channel/FormatPlaylists";
import PageSuspense from "@/components/PageSuspense";

async function Content({ params }: PageProps<"/[handle]/courses">) {
  return <FormatPlaylists handle={(await params).handle} format="course" />;
}

export default function ChannelCourses(props: PageProps<"/[handle]/courses">) {
  return (
    <PageSuspense>
      <Content {...props} />
    </PageSuspense>
  );
}
