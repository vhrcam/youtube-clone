"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { FILTERS, type FilterKey, DIMENSIONS, type Metric, METRICS, METRIC_KEYS, PERIODS, periodLabel, type ReportQuery } from "@/lib/insightTypes";
import { input } from "../styles";

export type Video = { id: string; title: string; thumbnail: string; short: boolean };
export type Group = { id: string; name: string; videos: string[] };
export type Options = Record<FilterKey, { value: string; label: string }[]>;

const row = "flex min-h-10 w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-hover disabled:text-muted disabled:hover:bg-transparent";
export const pill = "flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-studio-border px-3 text-sm hover:bg-hover";

export function Dropdown({ label, name, className = pill, panel = "", children }: { label: React.ReactNode; name?: string; className?: string; panel?: string; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative min-w-0">
      <button type="button" aria-label={name} title={name} aria-expanded={open} onClick={() => setOpen(!open)} className={className}>
        {label}
      </button>
      {open && <MenuPanel className={`top-full mt-1 max-h-[min(480px,70vh)] ${panel || "left-0 w-64"}`}>{children(close)}</MenuPanel>}
    </div>
  );
}

const Mark = ({ on }: { on: boolean }) => <span className="flex size-6 shrink-0 items-center justify-center">{on && <Icon name="check" size={20} />}</span>;

export function Choice<T extends string>({ value, options, onChange, name, disabled }: { value: T; options: Record<T, string>; onChange: (value: T) => void; name: string; disabled?: (value: T) => boolean }) {
  return (
    <Dropdown
      name={name}
      label={
        <>
          {options[value]}
          <Icon name="chevronDown" size={18} />
        </>
      }
    >
      {(close) =>
        (Object.keys(options) as T[]).map((key) => (
          <button
            key={key}
            type="button"
            role="menuitem"
            disabled={disabled?.(key)}
            onClick={() => {
              onChange(key);
              close();
            }}
            className={row}
          >
            <Mark on={key === value} />
            {options[key]}
          </button>
        ))
      }
    </Dropdown>
  );
}

export function ContentList({
  channel,
  videos,
  groups,
  current,
  onPick,
  onNew,
  onEdit,
}: {
  channel?: string;
  videos: Video[];
  groups: Group[];
  current: string | null;
  onPick: (entity: string) => void;
  onNew?: () => void;
  onEdit?: (group: Group) => void;
}) {
  const [tab, setTab] = useState<"videos" | "groups">(current?.startsWith("group") ? "groups" : "videos");
  const [q, setQ] = useState("");
  const match = (text: string) => text.toLowerCase().includes(q.trim().toLowerCase());
  const found = videos.filter((v) => match(v.title));
  const sets = groups.filter((g) => match(g.name));
  return (
    <div className="flex flex-col">
      <label className={`${input} mx-4 mb-1 flex h-10 items-center gap-2 px-3`}>
        <Icon name="search" size={20} className="text-muted" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your content" aria-label="Search your content" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <div role="tablist" className="flex border-b border-studio-border px-2">
        {(["videos", "groups"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-10 border-b-2 px-3 text-sm capitalize ${tab === t ? "border-text font-medium" : "border-transparent text-muted"}`}>
            {t}
          </button>
        ))}
      </div>
      {channel && !q && (
        <button type="button" onClick={() => onPick("channel")} className={row}>
          <Mark on={current === "channel"} />
          <span className="truncate font-medium">{channel}</span>
        </button>
      )}
      {tab === "videos" ? (
        found.length ? (
          found.slice(0, 100).map((v) => (
            <button key={v.id} type="button" onClick={() => onPick(`video:${v.id}`)} className={`${row} ${current === `video:${v.id}` ? "bg-hover" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.thumbnail} alt="" className={`h-9 shrink-0 rounded-sm object-cover ${v.short ? "w-5" : "w-16"}`} />
              <span className="line-clamp-2 min-w-0">{v.title}</span>
            </button>
          ))
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted">No videos found</p>
        )
      ) : (
        <>
          {sets.map((g) => (
            <div key={g.id} className={`flex items-center hover:bg-hover ${current === `group:${g.id}` ? "bg-hover" : ""}`}>
              <button type="button" onClick={() => onPick(`group:${g.id}`)} className="min-w-0 flex-1 py-2 pl-4 text-left text-sm">
                <span className="block truncate">{g.name}</span>
                <span className="block text-xs text-muted">
                  {g.videos.length} video{g.videos.length === 1 ? "" : "s"}
                </span>
              </button>
              {onEdit && (
                <button type="button" aria-label={`Edit ${g.name}`} title="Edit group" onClick={() => onEdit(g)} className="mr-2 flex size-9 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="edit" size={20} />
                </button>
              )}
            </div>
          ))}
          {!sets.length && <p className="px-4 pt-6 pb-4 text-center text-sm text-muted">{q ? "No groups found" : "Groups let you see the combined performance of several videos"}</p>}
          {onNew && (
            <button type="button" onClick={onNew} className={`${row} font-medium text-blue`}>
              <Icon name="add" />
              Create new group
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function PeriodPicker({ value, text, months, lifetime, plain, onChange }: { value: string; text: string; months: string[]; lifetime?: string; plain?: boolean; onChange: (period: string) => void }) {
  const [custom, setCustom] = useState(false);
  const [from, to] = value.includes("..") ? value.split("..") : ["", ""];
  const [range, setRange] = useState({ from, to });
  const today = months[0];
  const year = Number(today.slice(0, 4));
  const label = (period: string) => (period === "lifetime" && lifetime) || periodLabel(period);
  const groups = [Object.keys(PERIODS).sort((a, b) => Number(a === "lifetime") - Number(b === "lifetime") || Number(a) - Number(b)), [String(year), String(year - 1)], months.map((m) => m.slice(0, 7))];
  return (
    <Dropdown
      name="Date range"
      className={`flex min-h-12 items-center gap-4 px-3 py-1 text-left ${plain ? "w-60" : "w-full rounded-lg border border-studio-border hover:bg-hover"}`}
      panel="right-0 w-64"
      label={
        <>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted">{text}</span>
            <span className={`block ${plain ? "text-base leading-5" : "text-sm"}`}>{label(value)}</span>
          </span>
          <Icon name="chevronDown" />
        </>
      }
    >
      {(close) => {
        const pick = (period: string) => {
          onChange(period);
          close();
        };
        return custom ? (
          <form
            className="space-y-3 px-4 py-2 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              const [a, b] = [range.from, range.to].sort();
              pick(`${a}..${b}`);
            }}
          >
            {(["from", "to"] as const).map((key) => (
              <label key={key} className="block">
                <span className="mb-1 block text-xs text-muted">{key === "from" ? "Start date" : "End date"}</span>
                <input type="date" required min="2020-01-01" max={today} value={range[key]} onChange={(e) => setRange({ ...range, [key]: e.target.value })} className="h-10 w-full rounded-lg border border-studio-border bg-transparent px-3" />
              </label>
            ))}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCustom(false)} className="h-9 rounded-full px-4 font-medium hover:bg-hover">
                Cancel
              </button>
              <button className="h-9 rounded-full bg-cta px-4 font-medium text-cta-text">Apply</button>
            </div>
          </form>
        ) : (
          <>
            {groups.map((list, i) => (
              <div key={i} className="border-b border-studio-border py-1">
                {list.map((p) => (
                  <button key={p} type="button" role="menuitem" onClick={() => pick(p)} className={row}>
                    <Mark on={p === value} />
                    {i === 2 ? new Date(`${p}-01T00:00:00`).toLocaleDateString("en-US", { month: "long" }) : label(p)}
                  </button>
                ))}
              </div>
            ))}
            <button type="button" role="menuitem" onClick={() => setCustom(true)} className={row}>
              <Mark on={value.includes("..")} />
              Custom
            </button>
          </>
        );
      }}
    </Dropdown>
  );
}

export function FilterBar({ filters, options, onChange }: { filters: ReportQuery["filters"]; options: Options; onChange: (filters: ReportQuery["filters"]) => void }) {
  const [key, setKey] = useState<FilterKey | null>(null);
  const used = FILTERS.filter((f) => filters[f]);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Dropdown
        name="Filter"
        className="flex h-9 shrink-0 items-center gap-2 rounded-lg px-2 text-sm hover:bg-hover"
        label={
          <>
            <Icon name="filters" />
            {!used.length && <span className="text-muted">Filter</span>}
          </>
        }
      >
        {(close) =>
          key ? (
            <>
              <button type="button" onClick={() => setKey(null)} className={`${row} border-b border-studio-border font-medium`}>
                <Icon name="back" />
                {DIMENSIONS[key]}
              </button>
              {options[key].map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onChange({ ...filters, [key]: o.value });
                    setKey(null);
                    close();
                  }}
                  className={row}
                >
                  <Mark on={filters[key] === o.value} />
                  {o.label}
                </button>
              ))}
            </>
          ) : (
            FILTERS.map((f) => (
              <button key={f} type="button" role="menuitem" onClick={() => setKey(f)} className={row}>
                <span className="flex-1">{DIMENSIONS[f]}</span>
                <Icon name="chevronRight" />
              </button>
            ))
          )
        }
      </Dropdown>
      {used.map((f) => (
        <span key={f} className="flex h-8 items-center gap-1 rounded-lg bg-chip pr-1 pl-3 text-sm">
          {DIMENSIONS[f]}: {options[f].find((o) => o.value === filters[f])?.label ?? filters[f]}
          <button
            type="button"
            aria-label={`Remove ${DIMENSIONS[f]} filter`}
            onClick={() => onChange(Object.fromEntries(Object.entries(filters).filter(([k]) => k !== f)))}
            className="flex size-6 items-center justify-center rounded-full hover:bg-hover"
          >
            <Icon name="close" size={16} />
          </button>
        </span>
      ))}
    </div>
  );
}

export function ColumnPicker({ columns, available, onChange }: { columns: Metric[]; available: Record<Metric, boolean>; onChange: (columns: Metric[]) => void }) {
  return (
    <Dropdown name="Add metric" className="flex size-9 items-center justify-center rounded-full hover:bg-hover" panel="right-0 w-72" label={<Icon name="add" />}>
      {() =>
        (["Overview", "Reach", "Interactions"] as const).map((group) => (
          <fieldset key={group} className="border-b border-studio-border py-2 last:border-0">
            <legend className="float-left w-full px-4 py-1 text-xs text-muted">{group}</legend>
            {METRIC_KEYS.filter((m) => METRICS[m].group === group).map((m) => (
              <label key={m} className={`clear-both ${row} cursor-pointer ${available[m] ? "" : "text-muted line-through"}`}>
                <input
                  type="checkbox"
                  checked={columns.includes(m)}
                  disabled={columns.length === 1 && columns[0] === m}
                  onChange={(e) => onChange(e.target.checked ? [...columns, m] : columns.filter((c) => c !== m))}
                  className="size-[18px] accent-text"
                />
                {METRICS[m].label}
              </label>
            ))}
          </fieldset>
        ))
      }
    </Dropdown>
  );
}
