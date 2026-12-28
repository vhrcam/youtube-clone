type Kind = "computer" | "mobile" | "tablet" | "unknown";

const SYSTEMS: [RegExp, string, Kind][] = [
  [/iPhone|iPod/, "iPhone", "mobile"],
  [/iPad/, "iPad", "tablet"],
  [/Android.*Mobile/, "Android phone", "mobile"],
  [/Android/, "Android tablet", "tablet"],
  [/CrOS/, "Chromebook", "computer"],
  [/Windows/, "Windows computer", "computer"],
  [/Macintosh/, "Mac computer", "computer"],
  [/Linux/, "Linux computer", "computer"],
];

const BROWSERS: [RegExp, string][] = [
  [/Edg/, "Edge"],
  [/OPR\//, "Opera"],
  [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
];

export function deviceOf(userAgent: string | null) {
  const ua = userAgent ?? "";
  const [, name, kind] = SYSTEMS.find(([test]) => test.test(ua)) ?? [null, "Unknown device", "unknown" as Kind];
  return { name, kind, browser: BROWSERS.find(([test]) => test.test(ua))?.[1] ?? null };
}
