"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { createProduct, deleteProduct } from "@/lib/actions/shopping";
import { formatDate, formatPrice } from "@/lib/format";
import type { StudioProduct } from "@/lib/shopping";
import { useCan } from "./Access";
import { Box } from "./DetailsForm";

function AddProduct({ currency, onClose }: { currency: string; onClose: () => void }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pending, start] = useTransition();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await createProduct(new FormData(form.current!));
      if (res.error) return toast(res.error);
      toast("Product added");
      onClose();
      router.refresh();
    });
  };
  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form ref={form} onSubmit={submit} role="dialog" aria-label="Add product" className="flex max-h-full w-[min(760px,100%)] flex-col overflow-y-auto rounded-lg bg-studio-card shadow-xl">
        <div className="flex items-center justify-between border-b border-studio-border py-3 pr-3 pl-6">
          <h2 className="text-xl font-medium">Add product</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="flex flex-col gap-6 px-6 py-6 sm:flex-row">
          <label className="flex aspect-square w-full shrink-0 cursor-pointer self-start flex-col items-center justify-center overflow-hidden rounded border border-dashed border-studio-border text-[13px] text-muted hover:bg-hover sm:w-56">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              <>
                <Icon name="image" size={32} />
                <span className="mt-2">Upload product image</span>
              </>
            )}
            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setPreview(f ? URL.createObjectURL(f) : null);
              }}
            />
          </label>
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <Box label="Product name (required)" count={title.length} max={150}>
              <input name="title" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} placeholder="Add a name" className="mt-1 w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
            </Box>
            <Box label={`Price (${currency})`}>
              <input name="price" type="number" min="0.01" step="0.01" placeholder="0.00" className="mt-1 w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
            </Box>
            <Box label="Description" count={description.length} max={2000}>
              <textarea name="description" value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Tell viewers about this product" className="mt-1 w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-muted" />
            </Box>
            <Box label="Product link">
              <input name="url" type="url" placeholder="https://" className="mt-1 w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
            </Box>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-studio-border px-6 py-3">
          <button type="button" onClick={onClose} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
            Cancel
          </button>
          <button disabled={!title.trim() || !preview || pending} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:opacity-50">
            Add
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ProductTable({ products, currency }: { products: StudioProduct[]; currency: string }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [adding, setAdding] = useState(false);
  return (
    <>
      <div className="flex items-center justify-between border-b border-studio-border py-3">
        <p className="text-[13px] text-muted">Products you add can be tagged in your videos and show up in your channel&apos;s Store tab.</p>
        {canEdit && (
          <button onClick={() => setAdding(true)} className="h-9 shrink-0 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase">
            Add product
          </button>
        )}
      </div>
      {products.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="h-12 border-b border-studio-border text-xs text-muted">
                <th className="pl-4 font-medium">Product</th>
                <th className="w-28 font-medium">Price</th>
                <th className="w-32 font-medium">Tagged in</th>
                <th className="w-32 font-medium">Added</th>
                <th className="w-20" />
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="group h-[84px] border-b border-studio-border hover:bg-studio-bg">
                  <td className="py-2 pl-4">
                    <div className="flex items-center gap-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.image ?? ""} alt="" className="size-[64px] shrink-0 rounded bg-white object-cover" />
                      <span className="line-clamp-2">{p.title}</span>
                    </div>
                  </td>
                  <td>{formatPrice(p.price, p.currency)}</td>
                  <td>{p.tagged === 1 ? "1 video" : `${p.tagged} videos`}</td>
                  <td>{formatDate(p.createdAt)}</td>
                  <td className="pr-4 text-right">
                    {canEdit && (
                      <button
                        aria-label="Delete product"
                        title="Delete"
                        onClick={async () => {
                          await deleteProduct(p.id);
                          toast("Product deleted");
                          router.refresh();
                        }}
                        className="inline-flex size-9 items-center justify-center rounded-full opacity-0 group-hover:opacity-100 hover:bg-hover"
                      >
                        <Icon name="trash" size={20} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center py-24 text-center">
          <Icon name="shopping" size={96} className="text-muted" />
          <p className="mt-6 text-[15px]">No products yet</p>
          <p className="mt-1 text-[13px] text-muted">Add products to feature them in your videos and Store tab.</p>
        </div>
      )}
      {adding && <AddProduct currency={currency} onClose={() => setAdding(false)} />}
    </>
  );
}
