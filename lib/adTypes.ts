import type { ChannelRef } from "./session";

export type AdSlot = "pre" | "mid" | "shorts" | "home" | "search" | "watch";

export type Ad = {
  id: string;
  videoId: string;
  title: string;
  text: string;
  thumbnail: string;
  hls: string;
  duration: number;
  skipAfter: number | null;
  viewAfter: number;
  channel: ChannelRef;
  cta: string;
  href: string;
  site: string;
};

export type AdEvent = "impression" | "view" | "skip" | "click" | "complete";

export type Goal = "growth" | "views" | "visits";

export const GOALS: Record<Goal, { label: string; text: string; icon: "subscriptions" | "playSmall" | "globe"; bid: number }> = {
  growth: { label: "Audience growth", text: "Get more people to subscribe to your channel", icon: "subscriptions", bid: 60_000 },
  views: { label: "Video views", text: "Get more people to watch your video", icon: "playSmall", bid: 40_000 },
  visits: { label: "Website visits", text: "Send more people to your website", icon: "globe", bid: 90_000 },
};

export const CTAS = ["Learn more", "Visit site", "Shop now", "Sign up", "Get started", "Book now", "Get quote", "Contact us", "Download"];

export const AGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];

export const GENDERS = [
  ["female", "Female"],
  ["male", "Male"],
  ["unknown", "Unknown"],
] as const;

export const HEADLINE_MAX = 40;
export const TEXT_MAX = 90;
export const MIN_BUDGET = 1000;
export const MAX_BUDGET = 500_000;
export const MIN_AD_SECONDS = 10;
export const WATCH_AD_SHARE = 0.55;
export const SHORTS_AD_SHARE = 0.45;
export const MID_ROLL_SECONDS = 480;

export function evenBreaks(duration: number) {
  const at: number[] = [];
  if (duration >= MID_ROLL_SECONDS) for (let t = 240; t < duration - 60; t += 300) at.push(t);
  return at;
}
