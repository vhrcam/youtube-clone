"use client";

import { useState } from "react";
import { toast } from "@/components/Toast";
import { secondary } from "../styles";
import CropDialog, { type Shape, type Source } from "./CropDialog";

export type Picked = { file: Blob; url: string };

export function PickRow({
  title,
  help,
  head,
  spec,
  preview,
  buttons,
  children,
}: {
  title: string;
  help: string;
  head?: React.ReactNode;
  spec: string;
  preview: React.ReactNode;
  buttons: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <h3 className="text-base leading-[22px] font-medium">{title}</h3>
      <p className="text-sm leading-5 text-muted">{help}</p>
      {head}
      <div className="mt-2 flex flex-wrap gap-x-[30px] gap-y-4">
        <div className="flex h-40 w-[290px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-chip">{preview}</div>
        <div className="max-w-[340px]">
          <p className="text-sm leading-5 text-muted">{spec}</p>
          <div className="mt-2 flex gap-2">{buttons}</div>
          {children}
        </div>
      </div>
    </section>
  );
}

export default function ImagePick({
  title,
  help,
  head,
  spec,
  limit,
  least,
  shape,
  filled,
  required = false,
  preview,
  onPick,
  children,
}: {
  title: string;
  help: string;
  head?: React.ReactNode;
  spec: string;
  limit: number;
  least?: [width: number, height: number];
  shape?: Shape;
  filled: boolean;
  required?: boolean;
  preview: React.ReactNode;
  onPick: (image: Picked | null) => void;
  children?: React.ReactNode;
}) {
  const [source, setSource] = useState<Source | null>(null);

  const choose = async (file: File) => {
    if (file.size > limit * 1024 * 1024) return toast(`File is larger than ${limit}MB`);
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    const loaded = await image.decode().then(
      () => true,
      () => false,
    );
    if (!loaded) return toast("Invalid file format");
    const { naturalWidth: width, naturalHeight: height } = image;
    if (least && (width < least[0] || height < least[1])) return toast(`Your image must be at least ${least.join(" x ")} pixels`);
    if (shape) setSource({ url, type: file.type, width, height });
    else onPick({ file, url });
  };

  return (
    <>
      <PickRow
        title={title}
        help={help}
        head={head}
        spec={spec}
        preview={preview}
        buttons={
          <>
            <label className={`${secondary} cursor-pointer in-disabled:cursor-default in-disabled:opacity-50`}>
              {filled ? "Change" : "Upload"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp,image/bmp"
                aria-label={`${filled ? "Change" : "Upload"} ${title.toLowerCase()}`}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void choose(file);
                }}
              />
            </label>
            {filled && !required && (
              <button type="button" onClick={() => onPick(null)} className={secondary}>
                Remove
              </button>
            )}
          </>
        }
      >
        {children}
      </PickRow>
      {source && shape && (
        <CropDialog
          source={source}
          shape={shape}
          onClose={() => setSource(null)}
          onDone={(file) => {
            onPick({ file, url: URL.createObjectURL(file) });
            setSource(null);
          }}
        />
      )}
    </>
  );
}
