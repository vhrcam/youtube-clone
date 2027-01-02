"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { openProduct } from "@/components/shopping/ProductDialog";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/shopping";
import { useOtherPanels } from "./useOtherPanels";

const OWN = ["yt:products"];

export default function ProductsPanel({ videoId, products }: { videoId: string; products: Product[] }) {
  const [open, setOpen] = useState(false);
  useOtherPanels(open, OWN, () => setOpen(false));

  useEffect(() => {
    const onOpen = (e: Event) => (e as CustomEvent<{ videoId: string }>).detail.videoId === videoId && setOpen(true);
    window.addEventListener("yt:products", onOpen);
    return () => window.removeEventListener("yt:products", onOpen);
  }, [videoId]);

  if (!open) return null;

  return (
    <div data-open="" className="flex h-full flex-col overflow-hidden rounded-xl border border-black/20 bg-bg dark:border-white/20">
      <div className="flex h-14 shrink-0 items-center border-b border-divider pr-2 pl-4">
        <h2 className="flex-1 text-xl leading-7 font-bold">Products</h2>
        <button aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={() => setOpen(false)}>
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-2">
        {products.map((p) => (
          <button key={p.id} className="flex w-full items-start gap-3 px-4 py-2 text-left hover:bg-hover" onClick={() => openProduct(p, videoId)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.image ?? ""} alt="" className="size-20 shrink-0 rounded-lg bg-white object-cover" />
            <div className="min-w-0 flex-1">
              <div translate="no" className="line-clamp-2 text-sm leading-5">{p.title}</div>
              <div className="mt-1 text-sm font-medium">{formatPrice(p.price, p.currency)}</div>
              <div translate="no" className="truncate text-xs leading-[18px] text-muted">{p.store.name}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
