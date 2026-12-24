"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";

const ARROW = "absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-menu shadow-[0_4px_4px_rgba(0,0,0,0.3),0_0_4px_rgba(0,0,0,0.2)] hover:bg-chip-hover sm:grid";

export default function PostImages({ images, href }: { images: string[]; href: string }) {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  if (images.length === 1) {
    return (
      <Link href={href} className="block overflow-hidden rounded-xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[0]} alt="" className="w-full" />
      </Link>
    );
  }

  const go = (to: number) => row.current?.scrollTo({ left: to * row.current.clientWidth, behavior: "smooth" });

  return (
    <div className="relative">
      <div ref={row} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-xl">
        {images.map((src, i) => (
          <Link key={src} href={href} aria-label={`Image ${i + 1} of ${images.length}`} className="relative w-full shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading={i ? "lazy" : undefined} className="aspect-square w-full rounded-xl object-cover" />
            <span className="absolute right-2 bottom-2 grid size-7 place-items-center rounded bg-black/80 text-white">
              <Icon name="images" />
            </span>
          </Link>
        ))}
      </div>
      {at > 0 && (
        <button aria-label="Previous image" onClick={() => go(at - 1)} className={`${ARROW} -left-5`}>
          <Icon name="chevronLeft" />
        </button>
      )}
      {at < images.length - 1 && (
        <button aria-label="Next image" onClick={() => go(at + 1)} className={`${ARROW} -right-5`}>
          <Icon name="chevronRight" />
        </button>
      )}
    </div>
  );
}
