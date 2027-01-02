import type { PlaylistCard } from "@/lib/playlists";

export default function PlaylistPicture({ playlist: { image, thumbnail } }: { playlist: Pick<PlaylistCard, "image" | "thumbnail"> }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && <img src={image} alt="" loading="lazy" className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl" />}
      {(image ?? thumbnail) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={(image ?? thumbnail)!} alt="" loading="lazy" className={`absolute inset-0 size-full ${image ? "object-contain" : "object-cover"}`} />
      )}
    </>
  );
}
