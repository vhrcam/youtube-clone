import type { Metadata } from "next";
import { getVideo } from "@/lib/videos";
import Embed from "../Embed";

export async function generateMetadata({ params }: PageProps<"/embed/[id]">): Promise<Metadata> {
  const video = await getVideo((await params).id);
  return { title: video?.status === "ready" ? video.title : "YouTube" };
}

export default function EmbedPage({ params, searchParams }: PageProps<"/embed/[id]">) {
  return <Embed params={params} searchParams={searchParams} />;
}
