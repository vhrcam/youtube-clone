import type { Metadata } from "next";
import HashtagView from "@/components/hashtag/HashtagView";
import PageSuspense from "@/components/PageSuspense";

export async function generateMetadata({ params }: PageProps<"/hashtag/[tag]">): Promise<Metadata> {
  return { title: `#${decodeURIComponent((await params).tag)}` };
}

async function Content({ params }: PageProps<"/hashtag/[tag]">) {
  return <HashtagView raw={(await params).tag} shorts={false} />;
}

export default function Hashtag(props: PageProps<"/hashtag/[tag]">) {
  return (
    <PageSuspense>
      <Content {...props} />
    </PageSuspense>
  );
}
