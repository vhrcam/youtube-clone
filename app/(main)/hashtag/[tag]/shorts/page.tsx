import type { Metadata } from "next";
import { Suspense } from "react";
import HashtagView from "@/components/hashtag/HashtagView";

export async function generateMetadata({ params }: PageProps<"/hashtag/[tag]/shorts">): Promise<Metadata> {
  return { title: `#${decodeURIComponent((await params).tag)}` };
}

async function Content({ params }: PageProps<"/hashtag/[tag]/shorts">) {
  return <HashtagView raw={(await params).tag} shorts />;
}

export default function HashtagShorts(props: PageProps<"/hashtag/[tag]/shorts">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
