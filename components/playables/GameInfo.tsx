import Modal from "@/components/watch/Modal";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import type { Playable } from "@/lib/playables";

export default function GameInfo({ game, onClose }: { game: Playable; onClose: () => void }) {
  return (
    <Modal label="Game info" onClose={onClose} className="w-[344px] overflow-y-auto p-6">
      <h2 className="text-2xl leading-[34px] font-bold">Game info</h2>
      <div className="mt-3 flex gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/playables/${game.id}-icon.jpg`} alt="" className="size-[72px] rounded-lg object-cover" />
        <div className="min-w-0">
          <h3 className="text-lg leading-6 font-bold">{game.title}</h3>
          <p className="mt-1 text-sm leading-5 font-medium text-muted">{game.genre}</p>
        </div>
      </div>
      <p className="mt-3.5 rounded-lg bg-chip p-3 text-sm leading-5">{game.description}</p>
      <dl className="mt-3.5 space-y-3 text-sm leading-5">
        {[
          ["Developer", BRAND],
          ["Publisher", BRAND],
          ["Publish date", formatDate(game.published)],
        ].map(([name, value]) => (
          <div key={name} className="flex justify-between">
            <dt className="font-medium text-muted">{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex justify-end">
        <button onClick={onClose} className="h-10 rounded-full bg-text px-4 text-sm font-medium text-bg">
          OK
        </button>
      </div>
    </Modal>
  );
}
