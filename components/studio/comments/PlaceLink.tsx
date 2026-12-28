import Link from "next/link";
import { Icon } from "@/components/icons";
import type { Place } from "@/lib/studioComments";

export default function PlaceLink({ place }: { place: Place }) {
  return (
    <Link href={place.href} className="flex gap-3 self-start max-lg:hidden">
      <span className="flex h-[68px] w-[120px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-chip text-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {place.image ? <img src={place.image} alt="" className="size-full object-cover" /> : <Icon name="createPost" />}
      </span>
      <span className="line-clamp-3 text-sm leading-5 break-words">{place.title}</span>
    </Link>
  );
}
