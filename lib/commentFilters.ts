export const STATUSES = {
  published: ["Published", "Comments that everyone can see."],
  held: ["Held", "Comments waiting for your review. They're kept for up to 60 days."],
};
export const SORTS = { relevant: "Most relevant", newest: "Newest" };
export const RESPONSES = { unresponded: "Unresponded", responded: "Responded", new: "New replies to your response" };
export const CONTENT_TYPES = { videos: "Videos", shorts: "Shorts", posts: "My posts" };
export const AUDIENCES = { "1000": "1K", "10000": "10K", "100000": "100K", "1000000": "1M", "10000000": "10M" };

export const TOPICS: Record<string, RegExp> = {
  "Excitement and enthusiasm": /\b(love[ds]?|amazing|awesome|excited|exciting|best|incredible|wow|great|fantastic|can't wait|beautiful|favou?rite|insane|epic|hyped?|perfect|stunning|unreal|chills|big fan)\b|[🔥❤😍🎉🤩👏🚀]/giu,
  "Negative feedback": /\b((way )?too (loud|quiet|long|short|slow|fast|dark|bright)|a (bit|little) (loud|quiet|long|short|slow|dark|boring)|bad|worst|boring|hate[ds]?|wrong|disappoint(ed|ing)|terrible|annoying|unwatchable|misleading|clickbait|confusing|awful|poor|blurry|waste|unsubscribed|can't hear)\b|[👎😡😴]/giu,
};

export type CommentFilters = {
  status: keyof typeof STATUSES;
  sort: keyof typeof SORTS;
  search: string;
  similar: string;
  questions: boolean;
  response: keyof typeof RESPONSES | "";
  types: (keyof typeof CONTENT_TYPES)[];
  audience: keyof typeof AUDIENCES | "";
  subscribers: boolean;
  members: boolean;
  video: string;
};

export const SEARCH_LIMIT = 100;

type Params = Record<string, string | string[] | undefined>;

const pick = <T extends object, K extends string>(from: T, value: unknown, fallback: K) => (typeof value === "string" && Object.hasOwn(from, value) ? (value as Extract<keyof T, string>) : fallback);
const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, SEARCH_LIMIT) : "");

export const readFilters = (p: Params): CommentFilters => ({
  status: pick(STATUSES, p.status, "published"),
  sort: pick(SORTS, p.sort, "relevant"),
  search: text(p.search),
  similar: text(p.similar),
  questions: p.questions === "1",
  response: pick(RESPONSES, p.response, ""),
  types: text(p.types).split(",").filter((t): t is keyof typeof CONTENT_TYPES => Object.hasOwn(CONTENT_TYPES, t)),
  audience: pick(AUDIENCES, p.audience, ""),
  subscribers: p.subscribers === "1",
  members: p.members === "1",
  video: text(p.video),
});

export function commentsPath(f: Partial<CommentFilters>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(f)) {
    const flat = value === true ? "1" : Array.isArray(value) ? value.join(",") : value;
    if (flat && flat !== "published" && flat !== "relevant") query.set(key, String(flat));
  }
  return `/studio/comments${query.size ? `?${query}` : ""}`;
}
