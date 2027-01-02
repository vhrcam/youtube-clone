"use client";

import { useRef, useState } from "react";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";

export type Source = { url: string; type: string; width: number; height: number };
export type Shape = { title: string; ratio: number; width: number; least: number; areas?: boolean };

const CORNERS = [
  [0, 0, "cursor-nwse-resize"],
  [1, 0, "cursor-nesw-resize"],
  [0, 1, "cursor-nesw-resize"],
  [1, 1, "cursor-nwse-resize"],
] as const;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function whole({ width, height }: Source, ratio: number) {
  const w = Math.min(width, height * ratio);
  return { x: (width - w) / 2, y: (height - w / ratio) / 2, w };
}

function Area({ name, className }: { name: string; className: string }) {
  return (
    <span className={`pointer-events-none absolute border border-white/80 ${className}`}>
      <span className="absolute top-1 left-1/2 -translate-x-1/2 rounded bg-black/60 px-1.5 text-xs leading-5 whitespace-nowrap text-white">{name}</span>
    </span>
  );
}

export default function CropDialog({ source, shape, onClose, onDone }: { source: Source; shape: Shape; onClose: () => void; onDone: (file: Blob) => void }) {
  const { ratio } = shape;
  const [crop, setCrop] = useState(() => whole(source, ratio));
  const image = useRef<HTMLImageElement>(null);
  const percent = (n: number, of: number) => `${(n / of) * 100}%`;

  const drag = (e: React.PointerEvent, change: (dx: number, dy: number) => typeof crop) => {
    e.preventDefault();
    e.stopPropagation();
    const scale = source.width / image.current!.clientWidth;
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    target.onpointermove = (m) => setCrop(change((m.clientX - e.clientX) * scale, (m.clientY - e.clientY) * scale));
    target.onlostpointercapture = () => (target.onpointermove = null);
  };

  const move = (dx: number, dy: number) => ({ ...crop, x: clamp(crop.x + dx, 0, source.width - crop.w), y: clamp(crop.y + dy, 0, source.height - crop.w / ratio) });

  const resize = (right: number, bottom: number) => (dx: number, dy: number) => {
    const far = { x: crop.x + (right ? 0 : crop.w), y: crop.y + (bottom ? 0 : crop.w / ratio) };
    const room = Math.min(right ? source.width - far.x : far.x, (bottom ? source.height - far.y : far.y) * ratio);
    const w = clamp(crop.w + Math.max(right ? dx : -dx, (bottom ? dy : -dy) * ratio), Math.min(shape.least, room), room);
    return { w, x: right ? far.x : far.x - w, y: bottom ? far.y : far.y - w / ratio };
  };

  const arrows = (right: number, bottom: number) => (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]?.map((n) => (n * source.width) / 100);
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const [dx, dy] = step;
    if (right < 0) return setCrop(move(dx, dy));
    const grow = (right ? dx : -dx) + (bottom ? dy : -dy);
    setCrop(resize(right, bottom)(right ? grow : -grow, (bottom ? grow : -grow) / ratio));
  };

  const done = () => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(Math.min(shape.width, crop.w));
    canvas.height = Math.round(canvas.width / ratio);
    canvas.getContext("2d")!.drawImage(image.current!, crop.x, crop.y, crop.w, crop.w / ratio, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => blob && onDone(blob), source.type === "image/png" && !shape.areas ? "image/png" : "image/jpeg", 0.92);
  };

  return (
    <StudioDialog
      title={shape.title}
      width={shape.areas ? 880 : 640}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={() => setCrop(whole(source, ratio))} className={`${secondary} mr-auto`}>
            Reset
          </button>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" onClick={done} className={primary}>
            Done
          </button>
        </>
      }
    >
      <div className="flex justify-center">
        <div className="relative overflow-hidden select-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={image} src={source.url} alt="" draggable={false} className="block max-h-[min(460px,calc(100vh-280px))] max-w-full" />
          <div
            role="group"
            tabIndex={0}
            aria-label="Crop area. Use the arrow keys to move it"
            onPointerDown={(e) => drag(e, move)}
            onKeyDown={arrows(-1, -1)}
            style={{ left: percent(crop.x, source.width), top: percent(crop.y, source.height), width: percent(crop.w, source.width), aspectRatio: ratio }}
            className="absolute cursor-move touch-none shadow-[0_0_0_2000px_rgba(0,0,0,0.6)] outline outline-white focus-visible:outline-2 focus-visible:outline-blue"
          >
            {shape.areas && (
              <>
                <Area name="Viewable on TV" className="inset-0 border-0" />
                <Area name="Viewable on desktop" className="inset-x-0 inset-y-[35.3%]" />
                <Area name="Viewable on all devices" className="inset-x-[19.8%] inset-y-[35.3%] [&>span]:top-auto [&>span]:bottom-1" />
              </>
            )}
            {CORNERS.map(([right, bottom, cursor]) => (
              <span
                key={`${right}${bottom}`}
                role="group"
                tabIndex={0}
                aria-label={`${bottom ? "Bottom" : "Top"} ${right ? "right" : "left"} corner. Use the arrow keys to resize`}
                onPointerDown={(e) => drag(e, resize(right, bottom))}
                onKeyDown={arrows(right, bottom)}
                className={`absolute flex size-8 touch-none ${cursor} ${right ? "right-0 justify-end" : "left-0"} ${bottom ? "bottom-0 items-end" : "top-0"}`}
              >
                <span className="size-3 bg-white" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </StudioDialog>
  );
}
