export const COMMENT_MODES = ["on", "hold_some", "hold_strict", "hold_all", "paused", "off"] as const;
export type CommentMode = (typeof COMMENT_MODES)[number];

export const MODERATION: [CommentMode, string, string][] = [
  ["on", "None", "Don't hold any comments"],
  ["hold_some", "Basic", "Hold potentially inappropriate comments for review"],
  ["hold_strict", "Strict", "Hold a broader range of potentially inappropriate comments for review"],
  ["hold_all", "Hold all", "Hold all comments for review"],
];

export const COMMENTERS = { anyone: "Anyone", subscribers: "Subscribers and members", members: "Members only" };
export type Commenters = keyof typeof COMMENTERS;

const HOUR = 3_600_000;
export const WAITS: [number, string][] = [
  [0, "Any duration"],
  [HOUR, "1 hour"],
  [24 * HOUR, "1 day"],
  [7 * 24 * HOUR, "1 week"],
];
export const isWait = (ms: unknown): ms is number => WAITS.some(([value]) => value === ms);

export type UploadDefaults = {
  title: string;
  description: string;
  tags: string[];
  visibility: "public" | "unlisted" | "private";
  category: string;
  license: "youtube" | "cc";
  language: string | null;
  captionCert: string | null;
  comments: CommentMode;
  commentsWho: Commenters;
  commentsWait: number;
  commentsSort: "top" | "newest";
  showLikes: boolean;
};

export const readDefaults = (json: unknown): UploadDefaults => ({
  title: "",
  description: "",
  tags: [],
  visibility: "private",
  category: "People & Blogs",
  license: "youtube",
  language: null,
  captionCert: null,
  comments: "on",
  commentsWho: "anyone",
  commentsWait: 0,
  commentsSort: "top",
  showLikes: true,
  ...(json ? (JSON.parse(json as string) as Partial<UploadDefaults>) : {}),
});

export const CHAT_HOLDS = {
  none: ["None", "Don't hold any messages"],
  basic: ["Basic", "Hold potentially inappropriate messages"],
  strict: ["Strict", "Hold a broader range of potentially inappropriate messages"],
};
export type ChatHold = keyof typeof CHAT_HOLDS;

export const POST_HOLDS = {
  none: ["None", "Don't hold any viewer posts."],
  basic: ["Basic", "Hold potentially inappropriate posts."],
  all: ["Hold all", "Hold all viewer posts."],
};
export type PostHold = keyof typeof POST_HOLDS;

export const REMIXES = {
  all: "Allow video and audio remixing",
  audio: "Allow only audio remixing",
  none: "Don't allow remixing",
};
export type Remix = keyof typeof REMIXES;

export const CERTIFICATES: Record<string, string> = {
  never_aired: "This content has never aired on television in the U.S.",
  aired_without: "This content has only aired on television in the U.S. without captions",
  before_rule: "This content has not aired on U.S. television with captions since September 30, 2012.",
  outside_rule: "This content does not fall within a category of online programming that requires captions under FCC regulations (14 C.F.R. § 79).",
  exempt: "The FCC and/or U.S. Congress has granted an exemption from captioning requirements for this content.",
};
