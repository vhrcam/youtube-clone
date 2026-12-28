"use client";

import { useRouter } from "next/navigation";
import { RESEARCH, type ResearchKey, type ResearchQuery, researchHref } from "@/lib/researchTypes";
import { chip } from "../styles";
import { Choice } from "./Pickers";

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
          <Choice
            key={key}
            name={label}
            label={value ? (key === "type" ? options[value] : `${label}: ${options[value]}`) : label}
            className={chip(Boolean(value))}
            panel="left-0 w-52"
            value={value ?? ""}
            options={{ "": "Any", ...options }}
            onChange={(option) => go({ filters: Object.fromEntries(Object.entries({ ...filters, [key]: option }).filter(([, v]) => v)) })}
          />
        );
      })}
      <button type="button" aria-pressed={mine} onClick={() => go({ mine: !mine })} className={chip(mine)}>
        Watched by my viewers
      </button>
      {(mine || Object.keys(filters).length > 0) && (
        <button type="button" onClick={() => go({ mine: false, filters: {} })} className="h-8 rounded-lg px-3 text-sm font-medium hover:bg-hover">
          Clear all
        </button>
      )}
    </div>
  );
}
