import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import RemovalForm from "@/components/studio/copyright/RemovalForm";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { channelMatches, lastContact, ownVideos } from "@/lib/copyright";
import { NO_ADDRESS } from "@/lib/copyrightTypes";
import { regionsByName } from "@/lib/regions";

export const metadata: Metadata = { title: "New removal request" };

async function NewRequest({ searchParams }: { searchParams: PageProps<"/studio/copyright/new">["searchParams"] }) {
  const [me, { matches }] = await Promise.all([access("edit"), searchParams]);
  if (!me) return <NoAccess />;
  const ids = typeof matches === "string" ? matches.split(",") : [];
  const { id } = me.channel;
  const [fresh, archived, own, contact] = await Promise.all([channelMatches(id, "new", { ids }), channelMatches(id, "archived", { ids }), ownVideos(me.channel), lastContact(id)]);
  const reported = [...fresh, ...archived].map(({ match, original, matchStart, seconds, percent }) => {
    const whole = percent > 95;
    return {
      id: match.id,
      title: match.title,
      thumbnail: match.thumbnail,
      duration: match.duration,
      channel: match.channel.name,
      originalId: original.id,
      work: { type: "video" as const, title: original.title, link: "", from: whole ? null : matchStart, to: whole ? null : matchStart + seconds },
    };
  });
  return (
    <div className="px-8 pt-6 pb-10">
      <div className="flex items-center gap-2">
        <Link href="/studio/copyright" aria-label="Back to content detection" className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="back" />
        </Link>
        <h1 className="text-[32px] leading-10 font-bold">New removal request</h1>
      </div>
      <RemovalForm initial={reported} own={own} known={contact ?? { ...NO_ADDRESS, owner: "", name: me.name, email: me.email }} countries={regionsByName()} />
    </div>
  );
}

export default function NewRequestPage(props: PageProps<"/studio/copyright/new">) {
  return (
    <PageSuspense>
      <NewRequest searchParams={props.searchParams} />
    </PageSuspense>
  );
}
