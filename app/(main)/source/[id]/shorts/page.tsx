import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cache, Suspense } from "react";
import SoundView from "@/components/shorts/SoundView";
import Unavailable from "@/components/Unavailable";
import { BRAND } from "@/lib/brand";
import { viewer } from "@/lib/session";
import { getSound } from "@/lib/sounds";

const load = cache(async (id: string) => getSound(id, (await viewer())?.id ?? null));

export async function generateMetadata({ params }: PageProps<"/source/[id]/shorts">): Promise<Metadata> {
  const sound = await load((await params).id);
  return { title: sound?.title ?? { absolute: BRAND } };
}

async function Content({ params }: PageProps<"/source/[id]/shorts">) {
  const { id } = await params;
  const sound = await load(id);
  if (!sound) return <Unavailable />;
  if (sound.id !== id) redirect(`/source/${sound.id}/shorts`);
  return <SoundView sound={sound} />;
}

export default function SoundPage(props: PageProps<"/source/[id]/shorts">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
