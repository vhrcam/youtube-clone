import Link from "next/link";
import { Icon } from "@/components/icons";
import type { MixCard as Mix } from "@/lib/mixes";

function MixThumb({ mix, small = false }: { mix: Mix; small?: boolean }) {
  return (
    <div className="relative">
      <div className={`absolute -top-2 h-1 rounded-t-md bg-muted/30 ${small ? "inset-x-3" : "inset-x-4"}`} />
      <div className={`absolute -top-1 h-1 rounded-t-md bg-muted/50 ${small ? "inset-x-1.5" : "inset-x-2"}`} />
      <div className={`relative aspect-video overflow-hidden bg-skeleton ${small ? "rounded-lg" : "rounded-xl"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mix.thumbnail} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
        <span className="absolute right-2 bottom-2 flex items-center gap-0.5 rounded py-px pr-1 pl-0.5 text-xs leading-4 font-medium text-white [background:rgba(0,0,0,0.6)]">
          <Icon name="mix" size={16} />
          Mix
        </span>
        <span className="absolute inset-0 hidden items-center justify-center gap-2 bg-black/60 text-sm font-medium text-white group-hover:flex">
          <Icon name="playSmall" size={20} />
          Play all
        </span>
      </div>
    </div>
  );
}

function MixMeta({ className }: { className: string }) {
  return (
    <p className={`text-muted ${className}`}>
      YouTube<span className="ml-2">Playlist</span>
    </p>
  );
}

export default function MixCard({ mix }: { mix: Mix }) {
  return (
    <div className="group min-w-0">
      <Link href={mix.href} className="block" aria-label={`Play all: ${mix.title}`}>
        <MixThumb mix={mix} />
      </Link>
      <Link href={mix.href} title={mix.title}>
        <h3 className="mt-3 line-clamp-2 text-base leading-[22px] font-medium">{mix.title}</h3>
      </Link>
      <MixMeta className="mt-1 text-sm leading-5" />
    </div>
  );
}

export function CompactMix({ mix }: { mix: Mix }) {
  return (
    <div className="group flex gap-3 pt-2 max-[1000px]:flex-col max-[1000px]:gap-2">
      <Link href={mix.href} className="w-[62.4%] shrink-0 max-[1000px]:w-full" aria-label={`Play all: ${mix.title}`}>
        <MixThumb mix={mix} small />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={mix.href} title={mix.title}>
          <h3 className="line-clamp-2 text-sm leading-5 font-medium min-[1280px]:line-clamp-3">{mix.title}</h3>
        </Link>
        <MixMeta className="mt-0.5 text-xs leading-[18px] max-[1000px]:mt-1" />
      </div>
    </div>
  );
}
