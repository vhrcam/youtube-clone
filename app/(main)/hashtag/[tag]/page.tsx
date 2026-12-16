import type { Metadata } from "next";
import { Suspense } from "react";
import HashtagView from "@/components/hashtag/HashtagView";

export async function generateMetadata({ params }: PageProps<"/hashtag/[tag]">): Promise<Metadata> {
  return { title: `#${decodeURIComponent((await params).tag)}` };
}

async function Content({ params }: PageProps<"/hashtag/[tag]">) {
  return <HashtagView raw={(await params).tag} shorts={false} />;
}

export default function Hashtag(props: PageProps<"/hashtag/[tag]">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
