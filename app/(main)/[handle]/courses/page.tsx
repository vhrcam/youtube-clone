import { Suspense } from "react";
import FormatPlaylists from "@/components/channel/FormatPlaylists";

async function Content({ params }: PageProps<"/[handle]/courses">) {
  return <FormatPlaylists handle={(await params).handle} format="course" />;
}

export default function ChannelCourses(props: PageProps<"/[handle]/courses">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
