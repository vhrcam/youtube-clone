export const RESEARCH = {
  type: { label: "Type", options: { video: "Videos", short: "Shorts" } },
  views: { label: "Views", options: { "10000-": ">10K", "100000-": ">100K", "1000000-": ">1M" } },
  score: { label: "Outlier score", options: { "2-": ">2x", "5-": ">5x", "10-": ">10x" } },
  date: { label: "Upload date", options: { "0-7": "Last 7 days", "0-28": "Last 28 days", "0-90": "Last 90 days", "0-365": "Last 365 days" } },
  subs: { label: "Subscribers", options: { "0-1000": "<1K", "1000-10000": "1K–10K", "10000-100000": "10K–100K", "100000-1000000": "100K–1M", "1000000-": ">1M" } },
  length: { label: "Duration", options: { "0-180": "Under 3 minutes", "180-1200": "3–20 minutes", "1200-": "Over 20 minutes" } },
  age: { label: "Channel age", options: { "0-365": "Under 1 year", "365-1825": "1–5 years", "1825-": "Over 5 years" } },
} as const;

export type ResearchKey = keyof typeof RESEARCH;
export type ResearchQuery = { q: string; like: string | null; mine: boolean; filters: Partial<Record<ResearchKey, string>> };

export function parseResearch(params: Record<string, string | string[] | undefined>): ResearchQuery {
  const get = (key: string) => (typeof params[key] === "string" ? (params[key] as string).trim() : "");
  return {
    q: get("q").slice(0, 100),
    like: /^[\w-]{11}$/.test(get("like")) ? get("like") : null,
    mine: get("mine") === "1",
    filters: Object.fromEntries((Object.keys(RESEARCH) as ResearchKey[]).filter((k) => Object.hasOwn(RESEARCH[k].options, get(k))).map((k) => [k, get(k)])),
  };
}

export function researchHref({ q, like, mine, filters }: ResearchQuery) {
  const params = new URLSearchParams({ tab: "research", ...(q && { q }), ...(like && { like }), ...(mine && { mine: "1" }), ...filters });
  return `/studio/analytics?${params}`;
}
