"use client";

import { useCallback, useId, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { FILTERS, type FilterKey, DIMENSIONS, type Metric, METRICS, METRIC_KEYS, PERIODS, periodLabel, type ReportQuery } from "@/lib/insightTypes";
import { input, primary, secondary } from "../styles";

export type Video = { id: string; title: string; thumbnail: string; short: boolean };
export type Group = { id: string; name: string; videos: string[] };
export type Playlist = { id: string; title: string; thumbnail: string | null; count: number };
export type Options = Record<FilterKey, { value: string; label: string }[]>;

const row = "flex min-h-10 w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-hover disabled:text-muted disabled:hover:bg-transparent";
export const pill = "flex h-9 shrink-0 items-center gap-2 rounded-lg border border-studio-border px-3 text-sm hover:bg-hover";
export const box = "flex min-h-11 w-full items-center gap-3 rounded-lg border border-studio-border px-3 text-left text-sm hover:bg-hover";

export function Dropdown({ label, name, className = pill, panel = "w-64", align = "left", children }: { label: React.ReactNode; name?: string; className?: string; panel?: string; align?: "left" | "right"; children: (close: () => void) => React.ReactNode }) {
  const id = `drop${useId().replace(/\W/g, "")}`;
  const [open, setOpen] = useState(false);
  const close = useCallback(() => document.getElementById(id)?.hidePopover(), [id]);
  return (
    <div className="min-w-0">
      <button type="button" aria-label={name} title={name} aria-haspopup="menu" aria-expanded={open} popoverTarget={id} style={{ anchorName: `--${id}` }} className={className}>
        {label}
      </button>
      <div
        id={id}
        popover="auto"
        role="menu"
        onBeforeToggle={(e) => setOpen(e.newState === "open")}
        onToggle={(e) => e.newState === "open" && e.currentTarget.querySelector<HTMLElement>("input:not([type=checkbox])")?.focus()}
        style={{
          positionAnchor: `--${id}`,
          positionArea: align === "left" ? "bottom span-right" : "bottom span-left",
          positionTryFallbacks: "flip-block, bottom, top, left, right",
        }}
        className={`m-0 my-1 max-h-[min(480px,70vh)] overflow-y-auto rounded-xl bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.1)] dark:shadow-none ${panel}`}
      >
        {open && children(close)}
      </div>
    </div>
  );
}

const Mark = ({ on }: { on: boolean }) => <span className="flex size-6 shrink-0 items-center justify-center">{on && <Icon name="check" size={20} />}</span>;

export function Choice<T extends string>({ value, options, onChange, name, label, icon, className, panel, align }: { value: T; options: Record<T, string>; onChange: (value: T) => void; name: string; label?: string; icon?: IconName; className?: string; panel?: string; align?: "left" | "right" }) {
  return (
    <Dropdown
      name={name}
      className={className}
      panel={panel}
      align={align}
      label={
        <>
          {icon && <Icon name={icon} size={20} />}
          <span className="flex-1">{label ?? options[value]}</span>
          <Icon name="chevronDown" size={20} />
        </>
      }
    >
      {(close) =>
        (Object.keys(options) as T[]).map((key) => (
          <button
            key={key}
            type="button"
            role="menuitem"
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
  playlists,
  groups,
  current,
  onPick,
  onNew,
  onEdit,
}: {
  channel?: string;
  videos: Video[];
  playlists: Playlist[];
  groups: Group[];
  current: string | null;
  onPick: (entity: string) => void;
  onNew?: () => void;
  onEdit?: (group: Group) => void;
}) {
  const [tab, setTab] = useState<"videos" | "playlists" | "groups">(current?.startsWith("group") ? "groups" : current?.startsWith("playlist") ? "playlists" : "videos");
  const [q, setQ] = useState("");
  const match = (text: string) => text.toLowerCase().includes(q.trim().toLowerCase());
  const found = videos.filter((v) => match(v.title));
  const lists = playlists.filter((p) => match(p.title));
  const sets = groups.filter((g) => match(g.name));
  return (
    <div className="flex flex-col">
      <label className={`${input} mx-4 mb-1 flex h-10 items-center gap-2 px-3`}>
        <Icon name="search" size={20} className="text-muted" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your content" aria-label="Search your content" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <div role="tablist" className="flex border-b border-studio-border px-2">
        {(["videos", "playlists", "groups"] as const).map((t) => (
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
              <img src={v.thumbnail} alt="" className={`h-9 shrink-0 rounded object-cover ${v.short ? "w-5" : "w-16"}`} />
              <span className="line-clamp-2 min-w-0">{v.title}</span>
            </button>
          ))
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted">No videos found</p>
        )
      ) : tab === "playlists" ? (
        lists.length ? (
          lists.map((p) => (
            <button key={p.id} type="button" onClick={() => onPick(`playlist:${p.id}`)} className={`${row} ${current === `playlist:${p.id}` ? "bg-hover" : ""}`}>
              <span className="h-9 w-16 shrink-0 overflow-hidden rounded bg-skeleton">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.thumbnail && <img src={p.thumbnail} alt="" className="size-full object-cover" />}
              </span>
              <span className="min-w-0">
                <span className="line-clamp-1">{p.title}</span>
                <span className="block text-xs text-muted">
                  {p.count} video{p.count === 1 ? "" : "s"}
                </span>
              </span>
            </button>
          ))
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted">No playlists found</p>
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
      align={plain ? "right" : "left"}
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

export function Filters({ filters, options, onChange }: { filters: ReportQuery["filters"]; options: Options; onChange: (filters: ReportQuery["filters"]) => void }) {
  const [key, setKey] = useState<FilterKey | null>(null);
  return (
    <>
      {FILTERS.filter((f) => filters[f]).map((f) => (
        <div key={f} className="flex min-h-11 items-center gap-2 rounded-lg bg-chip py-1 pr-1 pl-3 text-sm">
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted">{DIMENSIONS[f]}</span>
            <span className="block truncate">{options[f].find((o) => o.value === filters[f])?.label ?? filters[f]}</span>
          </span>
          <button
            type="button"
            aria-label={`Remove ${DIMENSIONS[f]} filter`}
            onClick={() => onChange(Object.fromEntries(Object.entries(filters).filter(([k]) => k !== f)))}
            className="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-hover"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      ))}
      <Dropdown
        name="Add filter"
        className={box}
        label={
          <>
            <span className="flex-1 text-muted">Add filter</span>
            <Icon name="chevronDown" size={20} />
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
    </>
  );
}

function MetricList({ columns, available, onApply, onClose }: { columns: Metric[]; available: Record<Metric, boolean>; onApply: (columns: Metric[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState(columns);
  const [shut, setShut] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const groups = [...new Set(METRIC_KEYS.map((m) => METRICS[m].group))];
  const found = METRIC_KEYS.filter((m) => METRICS[m].label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="-my-2 flex max-h-[min(440px,70vh)] flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-studio-border pr-2 pl-4">
        <h3 className="text-sm font-medium">Metrics</h3>
        <button type="button" aria-label="Close" onClick={onClose} className="flex size-8 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search metrics" aria-label="Search metrics" className={`${input} h-9 w-full rounded-full! px-4 text-sm focus:border-text`} />
        {groups.map((group) => {
          const list = found.filter((m) => METRICS[m].group === group);
          const open = Boolean(q) || !shut.includes(group);
          return (
            list.length > 0 && (
              <section key={group} className="mt-3">
                <button type="button" aria-expanded={open} onClick={() => setShut(open ? [...shut, group] : shut.filter((g) => g !== group))} className="flex h-8 w-full items-center justify-between text-sm">
                  {group}
                  <Icon name={open ? "chevronUp" : "chevronDown"} size={18} />
                </button>
                {open &&
                  list.map((m) => (
                    <label key={m} className={`flex min-h-7 cursor-pointer items-center gap-2.5 py-0.5 text-sm ${available[m] ? "" : "text-muted"}`}>
                      <input type="checkbox" checked={picked.includes(m)} onChange={(e) => setPicked(e.target.checked ? [...picked, m] : picked.filter((c) => c !== m))} className="size-4 shrink-0 accent-text" />
                      {METRICS[m].label}
                    </label>
                  ))}
              </section>
            )
          );
        })}
        {!found.length && <p className="py-6 text-center text-sm text-muted">No metrics found</p>}
      </div>
      <div className="flex shrink-0 gap-3 border-t border-studio-border p-3">
        <button type="button" onClick={() => setPicked([])} className={`${secondary} h-8 flex-1`}>
          Deselect all
        </button>
        <button type="button" disabled={!picked.length} onClick={() => onApply(picked)} className={`${primary} h-8 flex-1`}>
          Apply
        </button>
      </div>
    </div>
  );
}

export function MetricPicker({ columns, available, add, onChange }: { columns: Metric[]; available: Record<Metric, boolean>; add?: boolean; onChange: (columns: Metric[]) => void }) {
  return (
    <Dropdown
      name={add ? "Add metric" : "Choose metrics"}
      className={add ? "flex size-8 items-center justify-center rounded-full text-text hover:bg-hover" : box}
      panel="w-[280px]"
      label={
        add ? (
          <Icon name="add" size={20} />
        ) : (
          <>
            <span className="min-w-0 flex-1 truncate">
              {METRICS[columns[0]].label}
              {columns.length > 1 && ` and ${columns.length - 1} more`}
            </span>
            <Icon name="chevronDown" size={20} />
          </>
        )
      }
    >
      {(close) => (
        <MetricList
          columns={columns}
          available={available}
          onClose={close}
          onApply={(next) => {
            onChange(next);
            close();
          }}
        />
      )}
    </Dropdown>
  );
}
