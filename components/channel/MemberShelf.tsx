import Link from "next/link";
import Avatar from "@/components/Avatar";
import JoinButton from "./JoinButton";

type Member = { id: string; name: string; handle: string; avatar: string | null };

export default function MemberShelf({ channel, members, join, signedIn }: { channel: { id: string; name: string }; members: Member[]; join: { member: boolean } | null; signedIn: boolean }) {
  return (
    <section className="border-b border-divider py-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold">Members</h2>
        {join && !join.member && <JoinButton channel={channel} signedIn={signedIn} />}
      </div>
      <ul className="no-scrollbar mt-4 flex gap-4 overflow-x-auto">
        {members.map((m) => (
          <li key={m.id} className="w-[72px] shrink-0">
            <Link href={`/@${m.handle}`} className="flex flex-col items-center gap-2 text-center" title={m.name}>
              <Avatar src={m.avatar} name={m.name} size={56} />
              <span className="w-full truncate text-xs text-muted">{m.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
