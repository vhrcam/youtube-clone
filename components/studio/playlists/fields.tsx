"use client";

import { textError, VIS } from "@/components/playlist/labels";
import type { Visibility } from "@/lib/playlists";
import type { Shape } from "../customize/CropDialog";
import ImagePick, { type Picked } from "../customize/ImagePick";
import { Box } from "../DetailsForm";

export const VISIBILITIES = (Object.keys(VIS) as Visibility[]).map((v) => [v, VIS[v].label] as const);

const SQUARE: Shape = { title: "Customize podcast thumbnail", ratio: 1, width: 1280, least: 300 };
const field = "mt-1 block w-full resize-none bg-transparent text-base outline-none placeholder:text-muted";
const message = (error: string | null) => error && <span className="text-[#cc0000] dark:text-[#ff4e45]">{error}</span>;

export const invalid = ({ title, description }: { title: string; description: string }) => !title.trim() || textError("title", title) !== null || textError("description", description) !== null;

export function TextFields<T extends { title: string; description: string }>({ label = "Title", value, rows = 4, onChange }: { label?: string; value: T; rows?: number; onChange: (value: T) => void }) {
  const [title, description] = [textError("title", value.title), textError("description", value.description)];
  return (
    <>
      <Box label={`${label} (required)`} count={value.title.length} max={150} error={title} action={message(title)}>
        <input aria-label="Title" value={value.title} maxLength={150} onChange={(e) => onChange({ ...value, title: e.target.value })} placeholder="Add title" className={field} />
      </Box>
      <Box label="Description" count={value.description.length} max={5000} error={description} action={message(description)}>
        <textarea aria-label="Description" value={value.description} maxLength={5000} onChange={(e) => onChange({ ...value, description: e.target.value })} placeholder="Add description" rows={rows} className={field} />
      </Box>
    </>
  );
}

export function PodcastImage({ url, onPick }: { url: string | null; onPick: (image: Picked | null) => void }) {
  return (
    <ImagePick
      title="Podcast thumbnail"
      help="Add a square picture that represents your podcast"
      spec="1280 x 1280 pixels is recommended. Use a JPG or PNG file that's 50MB or less."
      limit={50}
      shape={SQUARE}
      filled={url !== null}
      required
      preview={
        // eslint-disable-next-line @next/next/no-img-element
        url && <img src={url} alt="" className="h-full" />
      }
      onPick={onPick}
    />
  );
}
