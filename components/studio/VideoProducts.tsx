"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { setVideoProducts } from "@/lib/actions/shopping";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/shopping";

export default function VideoProducts({ videoId, products, tagged }: { videoId: string; products: Product[]; tagged: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(tagged);
  const [pending, start] = useTransition();
  const shown = tagged.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => Boolean(p));
  const save = () =>
    start(async () => {
      const res = await setVideoProducts(videoId, picked);
      if (res.error) return toast(res.error);
      toast(picked.length ? `${picked.length} product${picked.length === 1 ? "" : "s"} tagged` : "Products removed");
      setOpen(false);
      router.refresh();
    });
  return (
    <section className="rounded bg-studio-card px-4 py-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-medium">Shopping</h3>
        {products.length > 0 && (
          <button
            onClick={() => {
              setPicked(tagged);
              setOpen(true);
            }}
            className="h-9 rounded-sm px-2 text-sm font-medium text-blue uppercase hover:bg-blue-hover"
          >
            {tagged.length ? "Edit" : "Tag products"}
          </button>
        )}
      </div>
      {products.length ? (
        shown.length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {shown.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={p.image ?? ""} alt={p.title} title={p.title} className="size-14 rounded bg-white object-cover" />
            ))}
          </div>
        ) : (
          <p className="mt-1 text-[13px] text-muted">Tag products from your store so viewers can shop while they watch.</p>
        )
      ) : (
        <p className="mt-1 text-[13px] text-muted">
          <Link href="/studio/shopping" className="text-blue">
            Add products
          </Link>{" "}
          to your store to tag them in this video.
        </p>
      )}
      {open && (
        <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div role="dialog" aria-label="Tag products" className="flex max-h-full w-[min(560px,100%)] flex-col rounded-lg bg-studio-card shadow-xl">
            <div className="flex items-center justify-between border-b border-studio-border py-3 pr-3 pl-6">
              <h2 className="text-xl font-medium">Tag products</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="close" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto py-2">
              {products.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-4 px-6 py-2 hover:bg-hover">
                  <input
                    type="checkbox"
                    checked={picked.includes(p.id)}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))}
                    className="size-4 accent-[#065fd4]"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image ?? ""} alt="" className="size-12 rounded bg-white object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{p.title}</span>
                    <span className="block text-[13px] text-muted">{formatPrice(p.price, p.currency)}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-studio-border px-6 py-3">
              <span className="text-[13px] text-muted">{picked.length} selected</span>
              <div className="flex gap-2">
                <button onClick={() => setOpen(false)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
                  Cancel
                </button>
                <button onClick={save} disabled={pending} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:opacity-50">
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
