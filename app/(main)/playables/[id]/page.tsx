import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageSuspense from "@/components/PageSuspense";
import GamePlayer from "@/components/playables/GamePlayer";
import { bestScore, playables } from "@/lib/playables";
import { shareTags } from "@/lib/share";

const find = async (id: string) => (await playables()).find((g) => g.id === id);

export async function generateMetadata({ params }: PageProps<"/playables/[id]">): Promise<Metadata> {
  const game = await find((await params).id);
  if (!game) return {};
  const image = { url: `/playables/${game.id}.jpg`, width: 582, height: 815 };
  return { title: game.title, ...(await shareTags({ title: game.title, description: game.description, path: `/playables/${game.id}`, image, og: { type: "website" } })) };
}

async function Play({ params }: PageProps<"/playables/[id]">) {
  const game = await find((await params).id);
  if (!game) notFound();
  return <GamePlayer key={game.id} game={game} best={await bestScore(game.id)} />;
}

export default function PlayablePage(props: PageProps<"/playables/[id]">) {
  return (
    <PageSuspense>
      <Play {...props} />
    </PageSuspense>
  );
}
