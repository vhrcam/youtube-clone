import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import GamePlayer from "@/components/playables/GamePlayer";
import { bestScore, playables } from "@/lib/playables";

const find = async (id: string) => (await playables()).find((g) => g.id === id);

export async function generateMetadata({ params }: PageProps<"/playables/[id]">): Promise<Metadata> {
  const game = await find((await params).id);
  if (!game) return {};
  return { title: game.title, description: game.description, openGraph: { title: game.title, description: game.description, images: `/playables/${game.id}.jpg` } };
}

async function Play({ params }: PageProps<"/playables/[id]">) {
  const game = await find((await params).id);
  if (!game) notFound();
  return <GamePlayer key={game.id} game={game} best={await bestScore(game.id)} />;
}

export default function PlayablePage(props: PageProps<"/playables/[id]">) {
  return (
    <Suspense>
      <Play {...props} />
    </Suspense>
  );
}
