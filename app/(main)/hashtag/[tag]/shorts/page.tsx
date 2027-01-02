import type { Metadata } from "next";
import HashtagView from "@/components/hashtag/HashtagView";
import PageSuspense from "@/components/PageSuspense";

export async function generateMetadata({ params }: PageProps<"/hashtag/[tag]/shorts">): Promise<Metadata> {
  return { title: `#${decodeURIComponent((await params).tag)}` };
}

async function Content({ params }: PageProps<"/hashtag/[tag]/shorts">) {
  return <HashtagView raw={(await params).tag} shorts />;
}

export default function HashtagShorts(props: PageProps<"/hashtag/[tag]/shorts">) {
  return (
    <PageSuspense>
      <Content {...props} />
    </PageSuspense>
  );
}
