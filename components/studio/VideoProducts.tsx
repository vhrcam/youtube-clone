"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { setVideoProducts } from "@/lib/actions/shopping";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/shopping";
import StudioDialog from "./StudioDialog";
import { primary, secondary } from "./styles";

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
    <section className="rounded-lg border border-studio-border px-3 py-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-medium">Shopping</h3>
        {products.length > 0 && (
          <button
            onClick={() => {
              setPicked(tagged);
              setOpen(true);
            }}
            className={secondary}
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
          <p className="mt-1 text-sm text-muted">Tag products from your store so viewers can shop while they watch.</p>
        )
      ) : (
        <p className="mt-1 text-sm text-muted">
          <Link href="/studio/shopping" className="text-blue hover:underline">
            Add products
          </Link>{" "}
          to your store to tag them in this video.
        </p>
      )}
      {open && (
        <StudioDialog
          title="Tag products"
          scroll
          onClose={() => setOpen(false)}
          actions={
            <>
              <span className="mr-auto self-center text-sm text-muted">{picked.length} selected</span>
              <button type="button" onClick={() => setOpen(false)} className={secondary}>
                Cancel
              </button>
              <button type="button" onClick={save} disabled={pending} className={primary}>
                Save
              </button>
            </>
          }
        >
          {products.map((p) => (
            <label key={p.id} className="-mx-6 flex cursor-pointer items-center gap-4 px-6 py-2 hover:bg-hover">
              <input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} className="size-[18px] accent-text" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image ?? ""} alt="" className="size-12 rounded bg-white object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{p.title}</span>
                <span className="block text-sm text-muted">{formatPrice(p.price, p.currency)}</span>
              </span>
            </label>
          ))}
        </StudioDialog>
      )}
    </section>
  );
}
