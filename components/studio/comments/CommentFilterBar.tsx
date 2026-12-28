"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { AUDIENCES, type CommentFilters, commentsPath, CONTENT_TYPES, RESPONSES, SEARCH_LIMIT, SORTS, STATUSES, TOPICS } from "@/lib/commentFilters";
import { Dropdown } from "../insights/Pickers";
import { input, secondary } from "../styles";

type Extra = "questions" | "response" | "types" | "audience" | "subscribers" | "members";

const EXTRAS: Record<Extra, string> = {
  questions: "Questions",
  response: "Response status",
  types: "Content type",
  audience: "Subscriber count",
  subscribers: "Public subscribers",
  members: "Members",
};

export const chip = "flex h-8 shrink-0 items-center gap-1 rounded-lg bg-chip pr-1.5 pl-3 text-sm font-medium whitespace-nowrap hover:bg-chip-hover";
const row = "flex min-h-10 w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-hover";

const Mark = ({ on }: { on: boolean }) => <span className="size-5 shrink-0">{on && <Icon name="check" size={20} />}</span>;

const label = (text: string) => (
  <>
    {text}
    <Icon name="chevronDown" size={20} />
  </>
);

function Applied({ text, onClear }: { text: string; onClear: () => void }) {
  return (
    <span className={`${chip} hover:bg-chip`}>
      <span className="max-w-[260px] truncate">{text}</span>
      <button type="button" aria-label={`Remove filter ${text}`} onClick={onClear} className="flex size-6 items-center justify-center rounded-full hover:bg-hover">
        <Icon name="close" size={16} />
      </button>
    </span>
  );
}

function Search({ onSearch }: { onSearch: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSearch(text.trim());
      }}
      className="px-4 py-2"
    >
      <label className={`${input} flex h-10 items-center gap-2 px-3`}>
        <Icon name="searchSpark" size={20} />
        <input autoFocus value={text} maxLength={SEARCH_LIMIT} onChange={(e) => setText(e.target.value)} placeholder="Search comments by topic or meaning" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <p className="mt-1 text-right text-xs text-muted">{`${text.length}/${SEARCH_LIMIT}`}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {Object.keys(TOPICS).map((topic) => (
          <button key={topic} type="button" onClick={() => onSearch(topic)} className="h-8 rounded-lg border border-studio-border px-3 text-sm font-medium hover:bg-hover">
            {topic}
          </button>
        ))}
      </div>
    </form>
  );
}

function Extras({ filters, go }: { filters: CommentFilters; go: (patch: Partial<CommentFilters>) => void }) {
  const [at, setAt] = useState<Extra | null>(null);
  const [types, setTypes] = useState(filters.types);
  const rows = (options: Record<string, string>, key: "response" | "audience") =>
    Object.entries(options).map(([value, text]) => (
      <button key={value} type="button" onClick={() => go({ [key]: value })} className={row}>
        {text}
      </button>
    ));
  if (at === "response") return rows(RESPONSES, "response");
  if (at === "audience") return rows(Object.fromEntries(Object.entries(AUDIENCES).map(([n, text]) => [n, `${text} or more`])), "audience");
  if (at === "types") {
    return (
      <>
        {(Object.keys(CONTENT_TYPES) as (keyof typeof CONTENT_TYPES)[]).map((t) => (
          <label key={t} className={`${row} cursor-pointer`}>
            <input type="checkbox" checked={types.includes(t)} onChange={() => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t])} className="size-[18px] accent-text" />
            {CONTENT_TYPES[t]}
          </label>
        ))}
        <div className="flex justify-end px-4 pt-1 pb-2">
          <button type="button" disabled={!types.length} onClick={() => go({ types })} className={secondary}>
            Apply
          </button>
        </div>
      </>
    );
  }
  return (Object.keys(EXTRAS) as Extra[])
    .filter((key) => !(Array.isArray(filters[key]) ? filters[key].length : filters[key]))
    .map((key) => (
      <button key={key} type="button" onClick={() => (key === "questions" || key === "subscribers" || key === "members" ? go({ [key]: true }) : setAt(key))} className={row}>
        {EXTRAS[key]}
      </button>
    ));
}

export function StatusChip({ kind = "comments", value, onChange }: { kind?: "comments" | "posts"; value: keyof typeof STATUSES; onChange: (status: keyof typeof STATUSES) => void }) {
  return (
    <Dropdown className={chip} panel="left-0 w-80" label={label(STATUSES[value][0])}>
      {(close) =>
        (Object.keys(STATUSES) as (keyof typeof STATUSES)[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              close();
              onChange(key);
            }}
            className={`${row} items-start`}
          >
            <Mark on={key === value} />
            <span>
              {STATUSES[key][0]}
              <span className="block text-xs leading-[18px] text-muted">{STATUSES[key][1].replace("Comments", kind === "posts" ? "Posts" : "Comments")}</span>
            </span>
          </button>
        ))
      }
    </Dropdown>
  );
}

export default function CommentFilterBar({ filters, video, children }: { filters: CommentFilters; video: string | null; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (patch: Partial<CommentFilters>) => start(() => router.push(commentsPath({ ...filters, ...patch })));
  const applied: ([text: string, clear: Partial<CommentFilters>] | false)[] = [
    Boolean(filters.video) && [video ?? "This video", { video: "" }],
    Boolean(filters.similar) && ["Similar comments", { similar: "" }],
    filters.questions && [EXTRAS.questions, { questions: false }],
    filters.response !== "" && [RESPONSES[filters.response], { response: "" }],
    filters.types.length > 0 && [filters.types.map((t) => CONTENT_TYPES[t]).join(", "), { types: [] }],
    filters.audience !== "" && [`${AUDIENCES[filters.audience]}+ subscribers`, { audience: "" }],
    filters.subscribers && [EXTRAS.subscribers, { subscribers: false }],
    filters.members && [EXTRAS.members, { members: false }],
  ];
  return (
    <>
      <div className="flex min-h-12 flex-wrap items-center gap-2 py-2">
        <Icon name="filterList" className="mr-2 -ml-2" />
        <StatusChip value={filters.status} onChange={(status) => go({ status })} />
        <Dropdown className={chip} panel="left-0 w-48" label={label(SORTS[filters.sort])}>
          {(close) =>
            (Object.keys(SORTS) as (keyof typeof SORTS)[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  close();
                  go({ sort: key });
                }}
                className={row}
              >
                <Mark on={key === filters.sort} />
                {SORTS[key]}
              </button>
            ))
          }
        </Dropdown>
        {filters.search ? (
          <Applied text={`Search: ${filters.search}`} onClear={() => go({ search: "" })} />
        ) : (
          <Dropdown
            className={`${chip} pl-2`}
            panel="left-0 w-[360px] max-sm:-left-20 max-sm:w-[300px]"
            label={
              <>
                <Icon name="searchSpark" size={20} />
                {label("Search")}
              </>
            }
          >
            {(close) => (
              <Search
                onSearch={(search) => {
                  close();
                  go({ search, similar: "" });
                }}
              />
            )}
          </Dropdown>
        )}
        {applied.filter((a) => a !== false).map(([text, clear]) => (
          <Applied key={text} text={text} onClear={() => go(clear)} />
        ))}
        <Dropdown className="flex h-8 items-center px-1 text-base text-muted hover:text-text" panel="left-0 w-64" label="Filter">
          {(close) => (
            <Extras
              filters={filters}
              go={(patch) => {
                close();
                go(patch);
              }}
            />
          )}
        </Dropdown>
      </div>
      <div className={pending ? "pointer-events-none opacity-50" : ""}>{children}</div>
    </>
  );
}
