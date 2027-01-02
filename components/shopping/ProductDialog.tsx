"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { countElement } from "@/components/player/tracking";
import { useEscape } from "@/components/useEscape";
import { formatPrice } from "@/lib/format";
import { leave } from "@/lib/leave";
import type { Product } from "@/lib/shopping";

export function openProduct(product: Product, videoId?: string) {
  if (videoId) countElement(videoId, `product:${product.id}`);
  window.dispatchEvent(new CustomEvent<Product>("yt:product", { detail: product }));
}

export default function ProductDialog() {
  const [product, setProduct] = useState<Product | null>(null);
  useEffect(() => {
    const open = (e: Event) => setProduct((e as CustomEvent<Product>).detail);
    window.addEventListener("yt:product", open);
    return () => window.removeEventListener("yt:product", open);
  }, []);
  useEscape(() => setProduct(null), product != null);
  if (!product) return null;
  const store = `/@${product.store.handle}/store`;
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && setProduct(null)}>
      <div role="dialog" aria-label={product.title} className="relative flex max-h-full w-[min(880px,100%)] flex-col overflow-y-auto rounded-xl bg-menu shadow-xl sm:flex-row">
        <button onClick={() => setProduct(null)} aria-label="Close" className="absolute top-2 right-2 z-10 flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
        {product.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image} alt="" className="aspect-square w-full shrink-0 bg-white object-cover sm:w-[420px]" />
        )}
        <div className="flex flex-1 flex-col p-6">
          <h2 translate="no" className="pr-8 text-xl leading-7 font-medium">{product.title}</h2>
          <p className="mt-2 text-xl font-medium">{formatPrice(product.price, product.currency)}</p>
          <Link href={store} onClick={() => setProduct(null)} className="mt-4 flex items-center gap-3 self-start rounded-full py-1 pr-3 hover:bg-hover">
            <Avatar src={product.store.avatar} name={product.store.name} size={32} />
            <span translate="no" className="text-sm font-medium">{product.store.name}</span>
          </Link>
          {product.description && <p translate="no" className="mt-4 text-sm leading-5 whitespace-pre-line text-muted">{product.description}</p>}
          <div className="mt-auto flex flex-wrap gap-2 pt-6">
            {product.url ? (
              <a href={leave(product.url, "product_shelf")} target="_blank" rel="nofollow" className="flex h-9 items-center gap-2 rounded-full bg-text px-4 text-sm font-medium text-bg">
                Shop
                <Icon name="link" size={18} />
              </a>
            ) : (
              <Link href={store} onClick={() => setProduct(null)} className="flex h-9 items-center rounded-full bg-text px-4 text-sm font-medium text-bg">
                View store
              </Link>
            )}
          </div>
          <p className="mt-4 text-xs leading-4 text-muted">Prices and availability are set by the seller. YouTube doesn&apos;t sell these products.</p>
        </div>
      </div>
    </div>
  );
}
