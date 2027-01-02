"use client";

import Link from "next/link";
import { useRef } from "react";
import { Icon } from "@/components/icons";
import type { Product } from "@/lib/shopping";
import ProductCard from "./ProductCard";

export default function ProductShelf({ videoId, products, title }: { videoId: string; products: Product[]; title?: string }) {
  const row = useRef<HTMLDivElement>(null);
  if (!products.length) return null;
  const store = products[0].store;
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section className="my-6">
      <div className="mb-3 flex items-center gap-2">
        <Icon name="shopping" size={20} />
        <h2 className="flex-1 text-base font-bold">{title ?? `Shop the ${store.name}`}</h2>
        <Link href={`/@${store.handle}/store`} className="rounded-full px-3 py-1.5 text-sm font-medium text-blue hover:bg-blue-hover">
          View all
        </Link>
      </div>
      <div className="group/shelf relative">
        <div ref={row} className="no-scrollbar flex gap-3 overflow-x-auto">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} size="sm" videoId={videoId} />
          ))}
        </div>
        {products.length > 3 && (
          <>
            <button onClick={() => scroll(-1)} aria-label="Previous" className="absolute top-[55px] -left-4 hidden size-10 items-center justify-center rounded-full bg-menu shadow-md group-hover/shelf:flex">
              <Icon name="chevronLeft" />
            </button>
            <button onClick={() => scroll(1)} aria-label="Next" className="absolute top-[55px] -right-4 hidden size-10 items-center justify-center rounded-full bg-menu shadow-md group-hover/shelf:flex">
              <Icon name="chevronRight" />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
