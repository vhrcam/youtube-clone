"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { loadSubscribers } from "@/lib/actions/dashboard";
import type { Subscriber } from "@/lib/dashboard";
import { formatDate, formatSubscribers } from "@/lib/format";
import StudioDialog from "../StudioDialog";
import { input, secondary } from "../styles";
import Card from "./Card";

const PERIODS: [number, string][] = [
  [7, "Last 7 days"],
  [28, "Last 28 days"],
  [90, "Last 90 days"],
  [365, "Last 365 days"],
  [0, "Lifetime"],
];

function Everyone({ onClose }: { onClose: () => void }) {
  const [days, setDays] = useState(28);
  const [sort, setSort] = useState<"recent" | "count">("recent");
  const [list, setList] = useState<Subscriber[] | null>(null);
  useEffect(() => {
    let live = true;
    loadSubscribers(days, sort).then((rows) => live && setList(rows));
    return () => {
      live = false;
    };
  }, [days, sort]);
  const head = (id: "recent" | "count", label: string) => (
    <button onClick={() => setSort(id)} aria-pressed={sort === id} className={`flex items-center gap-1 ${sort === id ? "font-medium text-text" : "hover:text-text"}`}>
      {label}
      {sort === id && <Icon name="chevronDown" size={16} />}
    </button>
  );
  return (
    <StudioDialog title="Recent subscribers" width={720} scroll onClose={onClose}>
      <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Timeframe" className={`${input} h-10 px-3 text-sm`}>
        {PERIODS.map(([value, label]) => (
          <option key={value} value={value} className="bg-studio-card">
            {label}
          </option>
        ))}
      </select>
      <table className="mt-4 w-full text-left text-sm">
        <thead className="text-xs text-muted">
          <tr className="border-b border-studio-border">
            <th className="py-3 font-normal">Channel</th>
            <th className="py-3 font-normal max-sm:hidden">{head("recent", "Date subscribed")}</th>
            <th className="py-3 font-normal">{head("count", "Subscriber count")}</th>
          </tr>
        </thead>
        <tbody>
          {list?.map((s) => (
            <tr key={s.id} className="border-b border-studio-border last:border-0">
              <td className="py-3 pr-4">
                <Link href={`/@${s.handle}`} className="flex items-center gap-3">
                  <Avatar src={s.avatar} name={s.name} size={32} />
                  <span className="line-clamp-1 hover:underline">{s.name}</span>
                </Link>
              </td>
              <td className="py-3 pr-4 max-sm:hidden">{formatDate(s.at)}</td>
              <td className="py-3">{s.subscribers.toLocaleString("en-US")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {list && !list.length && <p className="py-10 text-center text-sm text-muted">No public subscribers in this timeframe</p>}
    </StudioDialog>
  );
}

export default function Subscribers({ list }: { list: Subscriber[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Card title="Recent subscribers">
      <p className="text-xs text-muted">Last 28 days</p>
      {list.length ? (
        <ul className="mt-3 space-y-4">
          {list.map((s) => (
            <li key={s.id}>
              <Link href={`/@${s.handle}`} className="flex items-center gap-3">
                <Avatar src={s.avatar} name={s.name} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{s.name}</span>
                  <span className="block text-xs text-muted">{formatSubscribers(s.subscribers)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">People who subscribe with public subscriptions show up here</p>
      )}
      <button onClick={() => setOpen(true)} className={`${secondary} mt-5`}>
        See all
      </button>
      {open && <Everyone onClose={() => setOpen(false)} />}
    </Card>
  );
}
