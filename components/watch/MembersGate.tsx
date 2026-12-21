import Avatar from "@/components/Avatar";

export default function MembersGate({ thumbnail, channel }: { thumbnail: string; channel: { name: string; avatar: string | null } }) {
  return (
    <div className="w-slot">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumbnail} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-black/75" />
      <div className="relative flex gap-2.5 px-[21px] pt-14 text-[#eee]">
        <Avatar src={channel.avatar} name={channel.name} size={100} />
        <div className="min-w-0">
          <div className="text-xl leading-6">Members-only content</div>
          <div className="text-sm leading-[17px]">Join this channel to get access to members-only content like this video, and other exclusive perks.</div>
        </div>
      </div>
    </div>
  );
}
