"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { RESEARCH, type ResearchKey, type ResearchQuery, researchHref } from "@/lib/researchTypes";
import { Dropdown } from "./Pickers";

const chip = (on: boolean) => `flex h-8 shrink-0 items-center gap-1 rounded-lg px-3 text-sm font-medium ${on ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"}`;

export default function ResearchFilters({ query }: { query: ResearchQuery }) {
  const router = useRouter();
  const go = (patch: Partial<ResearchQuery>) => router.push(researchHref({ ...query, ...patch }), { scroll: false });
  const { filters, mine } = query;
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {(Object.keys(RESEARCH) as ResearchKey[]).map((key) => {
        const options = RESEARCH[key].options as Record<string, string>;
        const { label } = RESEARCH[key];
        const value = filters[key];
        return (
          <Dropdown
            key={key}
            name={label}
            className={chip(Boolean(value))}
            panel="left-0 w-52"
            label={
              <>
                {value ? (key === "type" ? options[value] : `${label}: ${options[value]}`) : label}
                <Icon name="chevronDown" size={18} />
              </>
            }
          >
            {(close) =>
              Object.entries({ "": "Any", ...options }).map(([option, text]) => (
                <button
                  key={option}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    go({ filters: Object.fromEntries(Object.entries({ ...filters, [key]: option }).filter(([, v]) => v)) });
                    close();
                  }}
                  className="flex h-10 w-full items-center gap-3 px-4 text-left text-sm hover:bg-hover"
                >
                  <span className="flex size-6 items-center justify-center">{(value ?? "") === option && <Icon name="check" size={20} />}</span>
                  {text}
                </button>
              ))
            }
          </Dropdown>
        );
      })}
      <button type="button" aria-pressed={mine} onClick={() => go({ mine: !mine })} className={chip(mine)}>
        Watched by my viewers
      </button>
      {(mine || Object.keys(filters).length > 0) && (
        <button type="button" onClick={() => go({ mine: false, filters: {} })} className="h-8 rounded-lg px-3 text-sm font-medium text-blue hover:bg-blue-hover">
          Clear all
        </button>
      )}
    </div>
  );
}
