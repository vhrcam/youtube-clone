"use client";

import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/shopping";
import { openProduct } from "./ProductDialog";

export default function ProductCard({ product, size = "md", videoId }: { product: Product; size?: "sm" | "md"; videoId?: string }) {
  return (
    <button onClick={() => openProduct(product, videoId)} className={`group flex shrink-0 flex-col text-left ${size === "sm" ? "w-[150px]" : "w-full"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={product.image ?? ""} alt="" className="aspect-square w-full rounded-xl bg-white object-cover transition-transform group-hover:brightness-95" />
      <span translate="no" className="mt-2 line-clamp-2 text-sm leading-5">{product.title}</span>
      <span className="mt-1 text-sm font-medium">{formatPrice(product.price, product.currency)}</span>
      <span translate="no" className="truncate text-xs leading-[18px] text-muted">{product.store.name}</span>
    </button>
  );
}
