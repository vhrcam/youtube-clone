export type Level = "standard" | "intermediate" | "advanced";

export const FEATURES = {
  longVideos: ["intermediate", "upload videos longer than 15 minutes"],
  thumbnails: ["intermediate", "use custom thumbnails"],
  live: ["intermediate", "stream live"],
  podcasts: ["intermediate", "create a podcast"],
  partner: ["advanced", "apply for monetization"],
  appeals: ["advanced", "appeal copyright claims"],
  pins: ["advanced", "pin comments"],
  promotions: ["advanced", "promote your videos"],
  tests: ["advanced", "use A/B testing"],
  rss: ["advanced", "upload from an RSS feed"],
  languages: ["advanced", "add audio and thumbnails in other languages"],
} as const satisfies Record<string, [Level, string]>;

export type Feature = keyof typeof FEATURES;

export const TOO_LONG = "Video is too long";

const ORDER: Level[] = ["standard", "intermediate", "advanced"];

export const unlocks = (level: Level, feature: Feature) => ORDER.indexOf(level) >= ORDER.indexOf(FEATURES[feature][0]);

export const needs = (feature: Feature) => `${FEATURES[feature][0] === "advanced" ? "Get access to advanced features" : "Verify your phone number"} to ${FEATURES[feature][1]}`;
