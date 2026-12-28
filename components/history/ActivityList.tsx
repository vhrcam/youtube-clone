"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { PlayMark } from "@/components/Logo";
import { toast } from "@/components/Toast";
import { deleteActivity, deleteActivityRange, loadActivity } from "@/lib/actions/history";
import { GOOGLE } from "@/lib/brand";
import { formatDuration } from "@/lib/format";
import type { ActivityItem, ActivityKind } from "@/lib/history";
import { line, link, muted, round, Spinner, textButton } from "./activity";
import GDialog from "./GDialog";

type Day = { label: string; from: number; to: number };

function dayOf(item: ActivityItem): Day {
  const from = new Date(item.at).setHours(0, 0, 0, 0);
  const end = new Date(from);
  end.setDate(end.getDate() + 1);
  return { label: item.day, from, to: end.getTime() };
}

function Row({ item, onDelete, onDetails }: { item: ActivityItem; onDelete: () => void; onDetails: () => void }) {
  return (
    <li className={`flex gap-4 border-t py-3 pr-2 pl-4 ${line}`}>
      <PlayMark className="mt-0.5 h-4 w-6 shrink-0" />
      <div className="min-w-0 flex-1 text-sm leading-5">
        <p className={`text-xs ${muted}`}>YouTube</p>
        <p className="mt-1 text-base leading-6 break-words">
          {item.verb}{" "}
          <Link translate="no" href={item.href} className={link}>
            {item.title}
          </Link>
        </p>
        {item.sub && (
          <Link translate="no" href={item.sub.href} className={`block w-fit hover:underline ${muted}`}>
            {item.sub.text}
          </Link>
        )}
        {item.text && <p translate="no" className="mt-1 line-clamp-6 break-words whitespace-pre-line">{item.text}</p>}
        {item.note && <p className={`mt-1 ${muted}`}>{item.note}</p>}
        <p className={`mt-1 text-xs ${muted}`}>
          {item.time} •{" "}
          <button onClick={onDetails} className="hover:underline">
            Details
          </button>
        </p>
      </div>
      {item.thumb && (
        <Link href={item.href} tabIndex={-1} className="relative mt-1 aspect-video w-[120px] shrink-0 self-start overflow-hidden rounded-lg bg-[#444746]/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.thumb.src} alt="" className="size-full object-cover" />
          <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 text-xs font-medium text-white">{formatDuration(item.thumb.duration)}</span>
        </Link>
      )}
      <button aria-label={`Delete activity item ${item.verb} ${item.title}`} onClick={onDelete} className={`${round} size-10 self-start`}>
        <Icon name="close" />
      </button>
    </li>
  );
}

function Details({ item, saved, onClose }: { item: ActivityItem; saved: boolean; onClose: () => void }) {
  return (
    <GDialog label="Details" onClose={onClose}>
      <div className="flex items-center gap-3">
        <PlayMark className="h-5 w-7" />
        <span className="text-sm font-medium">YouTube</span>
      </div>
      <p className="mt-4 text-base break-words">
        {item.verb}{" "}
        <Link translate="no" href={item.href} className={link}>
          {item.title}
        </Link>
      </p>
      {item.text && <p translate="no" className="mt-2 text-sm break-words whitespace-pre-line">{item.text}</p>}
      {item.note && <p className={`mt-2 text-sm ${muted}`}>{item.note}</p>}
      <p className={`mt-2 text-sm ${muted}`}>{item.when}</p>
      {saved && (
        <div className={`mt-6 border-t pt-4 ${line}`}>
          <h3 className="text-base font-medium">Why is this activity saved?</h3>
          <p className={`mt-2 text-sm leading-5 ${muted}`}>This activity was saved to your {GOOGLE} Account because the following settings were on: YouTube History.</p>
        </div>
      )}
      <div className="mt-6 flex justify-end">
        <button onClick={onClose} className={textButton}>
          Close
        </button>
      </div>
    </GDialog>
  );
}

export default function ActivityList({ kind, query = "", initial, next: firstNext }: { kind: ActivityKind; query?: string; initial: ActivityItem[]; next: number | null }) {
  const [items, setItems] = useState(initial);
  const [next, setNext] = useState(firstNext);
  const [details, setDetails] = useState<ActivityItem | null>(null);
  const [day, setDay] = useState<Day | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const loading = useRef(false);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || next == null) return;
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting || loading.current) return;
        loading.current = true;
        const page = await loadActivity(kind, query, next);
        setItems((list) => [...list, ...page.items.filter((i) => !list.some((x) => x.id === i.id))]);
        setNext(page.next);
        loading.current = false;
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [kind, query, next]);

  const remove = async (item: ActivityItem) => {
    setItems((list) => list.filter((i) => i.id !== item.id));
    await deleteActivity(item.id);
    toast("Item deleted");
  };

  const removeDay = async (d: Day) => {
    setDay(null);
    setItems((list) => list.filter((i) => i.at < d.from || i.at >= d.to));
    await deleteActivityRange(d.from, d.to);
    toast("Deletion complete");
  };

  const groups: { day: Day; items: ActivityItem[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last?.day.label === item.day) last.items.push(item);
    else groups.push({ day: dayOf(item), items: [item] });
  }

  return (
    <div>
      {groups.map((group) => (
        <section key={group.day.label} className={`mb-4 overflow-hidden rounded-xl border ${line}`}>
          <div className="flex min-h-12 items-center justify-between pr-2 pl-4">
            <h2 className="py-3 text-base font-medium">{group.day.label}</h2>
            {kind === "youtube" && (
              <button aria-label={`Delete activity from ${group.day.label}`} onClick={() => setDay(group.day)} className={`${round} size-10`}>
                <Icon name="close" />
              </button>
            )}
          </div>
          <ul>
            {group.items.map((item) => (
              <Row key={item.id} item={item} onDelete={() => remove(item)} onDetails={() => setDetails(item)} />
            ))}
          </ul>
        </section>
      ))}
      {next != null ? (
        <div ref={sentinel}>
          <Spinner />
        </div>
      ) : items.length ? (
        <p className={`py-6 text-center text-sm ${muted}`}>Looks like you&apos;ve reached the end</p>
      ) : (
        <p className={`py-16 text-center text-base ${muted}`}>No activity.</p>
      )}
      {details && <Details item={details} saved={kind === "youtube"} onClose={() => setDetails(null)} />}
      {day && (
        <GDialog label={`Delete activity from ${day.label}?`} onClose={() => setDay(null)}>
          <h2 className="text-2xl">Delete activity from {day.label}?</h2>
          <p className={`mt-4 text-sm leading-5 ${muted}`}>Your YouTube watch and search history from {day.label === "Today" || day.label === "Yesterday" ? day.label.toLowerCase() : day.label} will be deleted.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button onClick={() => setDay(null)} className={textButton}>
              Cancel
            </button>
            <button onClick={() => removeDay(day)} className={textButton}>
              Delete
            </button>
          </div>
        </GDialog>
      )}
    </div>
  );
}
