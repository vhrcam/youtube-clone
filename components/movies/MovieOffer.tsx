"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { openCheckout } from "@/components/purchase/Checkout";
import { toast } from "@/components/Toast";
import Modal, { CloseButton, Confirm } from "@/components/watch/Modal";
import { getMovie, startRental } from "@/lib/actions/movies";
import { FINISH_HOURS, fromPrice, type Movie, type MovieRight, type Owned, START_DAYS, timeLeft } from "@/lib/movieTypes";
import { formatMoney } from "@/lib/supers";

type Props = { id: string; title: string; length: string; movie: Movie; owned: Owned | null; signedIn: boolean; now: number };

const CHOICES: { kind: MovieRight; label: string; text: string }[] = [
  { kind: "rent", label: "Rent", text: `${START_DAYS} days to start watching, then ${FINISH_HOURS} hours to finish` },
  { kind: "buy", label: "Buy", text: "Watch it as often as you like" },
];

const solid = "h-9 shrink-0 rounded-full bg-cta px-4 text-sm font-medium text-cta-text disabled:opacity-50";

export default function MovieOffer({ id, title, length, movie, owned, signedIn, now }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const price = fromPrice(movie);
  const choices = CHOICES.filter((c) => movie[c.kind] != null && !(owned && c.kind === "rent"));
  const status =
    price == null ? "Free with ads" : owned?.kind === "buy" ? "You own this movie" : owned ? (owned.started ? `Rented • ${timeLeft(owned.until!, now)} to finish` : `Rented • ${timeLeft(owned.until!, now)} to start`) : "Buy or rent to watch the full movie";

  const pick = async (kind: MovieRight, label: string) => {
    setOpen(false);
    setBusy(true);
    const paid = await openCheckout({ title, detail: `${label} • HD`, price: movie[kind]!, button: label });
    const result = paid ? await getMovie(id, kind) : null;
    setBusy(false);
    if (!result) return;
    toast("error" in result ? result.error : kind === "buy" ? "Movie bought. It's in your purchases." : "Movie rented. It's in your purchases.");
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-chip px-4 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-base leading-[22px] font-medium">{status}</p>
        <p className="text-sm leading-5 text-muted">{`${movie.rating} • ${movie.year} • ${movie.genre} • ${length}`}</p>
      </div>
      {price != null && choices.length > 0 && (
        <button disabled={busy} onClick={() => (signedIn ? setOpen(true) : router.push(`/signin?next=${encodeURIComponent(`/watch?v=${id}`)}`))} className={solid}>
          {owned ? `Buy ${formatMoney(movie.buy!)}` : `From ${formatMoney(price)}`}
        </button>
      )}
      {open && (
        <Modal label="Buy or rent" onClose={() => setOpen(false)} className="w-[480px]">
          <CloseButton onClick={() => setOpen(false)} />
          <h2 translate="no" className="px-6 pt-5 pr-14 text-xl leading-7 font-bold">{title}</h2>
          <p className="px-6 pt-1 pb-2 text-sm text-muted">{`${movie.rating} • ${movie.year} • ${length}`}</p>
          <ul className="pb-3">
            {choices.map((c) => (
              <li key={c.kind} className="flex items-center gap-4 px-6 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-medium">{c.label}</p>
                  <p className="text-sm text-muted">{c.text}</p>
                </div>
                <button onClick={() => pick(c.kind, c.label)} aria-label={`${c.label} for ${formatMoney(movie[c.kind]!)}`} className={solid}>
                  {formatMoney(movie[c.kind]!)}
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </div>
  );
}

export function MovieStart({ id, title, poster, until, now }: { id: string; title: string; poster: string; until: number; now: number }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="w-slot">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-black/70" />
      <div className="relative flex h-full flex-col items-center justify-center gap-4 px-6 text-center text-white">
        <p className="text-xl leading-7 font-medium">Your rental is ready</p>
        <p className="text-sm leading-5 text-white/80">{`${timeLeft(until, now)} to start watching`}</p>
        <button onClick={() => setAsking(true)} className="h-10 rounded-full bg-white px-5 text-sm font-medium text-[#0f0f0f] hover:bg-[#e5e5e5]">
          Start watching
        </button>
      </div>
      {asking && (
        <Confirm title="Start your rental?" action="Start watching" onConfirm={() => startRental(id)} onClose={() => setAsking(false)}>
          <p>{`Once you start, you'll have ${FINISH_HOURS} hours to finish ${title}.`}</p>
        </Confirm>
      )}
    </div>
  );
}

export function MovieGate({ poster }: { poster: string }) {
  return (
    <div className="w-slot">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-black/70" />
      <p className="relative flex h-full items-center justify-center px-6 text-center text-xl leading-7 text-white">Buy or rent this movie to watch it</p>
    </div>
  );
}
