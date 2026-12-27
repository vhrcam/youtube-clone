export const COMMENT_MODES = ["on", "hold_some", "hold_strict", "hold_all", "paused", "off"] as const;
export type CommentMode = (typeof COMMENT_MODES)[number];

export const MODERATION: [CommentMode, string, string][] = [
  ["on", "None", "Don't hold any comments"],
  ["hold_some", "Basic", "Hold potentially inappropriate comments for review"],
  ["hold_strict", "Strict", "Hold a broader range of potentially inappropriate comments for review"],
  ["hold_all", "Hold all", "Hold all comments for review"],
];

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
