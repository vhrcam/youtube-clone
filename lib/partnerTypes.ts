import { SHORTS_AD_SHARE, WATCH_AD_SHARE } from "./adTypes";
import { CREATOR_SHARE } from "./supers";

const share = (n: number) => `${Math.round(n * 100)}%`;

export const AGREEMENTS = {
  base: {
    name: "YouTube Partner Program base terms",
    terms: [
      "Your channel has to follow YouTube's Community Guidelines, Terms of Service and monetization policies.",
      "You keep the rights to your videos and need the rights to everything in them that you earn from.",
      "Your channel is reviewed as a whole, and checked again over time.",
      "If your channel isn't accepted, you can apply again 30 days later.",
    ],
  },
  watch: {
    name: "Watch Page Monetization Module",
    terms: [
      "Earn from ads that show before, during, after and around your long videos and live streams, on YouTube and on other sites.",
      `You get ${share(WATCH_AD_SHARE)} of the revenue from these ads.`,
      "Earn when YouTube Premium members watch your long videos and live streams.",
      "Turning on ads for a video means you have the rights to all of its video and audio.",
    ],
  },
  shorts: {
    name: "Shorts Monetization Module",
    terms: [
      "Share the revenue from ads that show between videos in the Shorts Feed, starting on the day you accept.",
      `You get ${share(SHORTS_AD_SHARE)} of the revenue allocated to your Shorts.`,
      "Only views of Shorts that follow the advertiser-friendly guidelines count.",
      "Earn when YouTube Premium members watch your Shorts.",
    ],
  },
  commerce: {
    name: "Commerce Product Module",
    terms: [
      "Earn from channel memberships, Super Chat, Super Stickers, Super Thanks and Shopping.",
      `You get ${share(CREATOR_SHARE)} of the revenue from memberships and Supers.`,
      "You're responsible for giving your members the perks you promise.",
      "After you accept, turn on each feature you want to use.",
    ],
  },
};

export type Agreement = keyof typeof AGREEMENTS;
export type Payee = { id: string; type: "individual" | "business"; name: string; country: string; linkedAt: number };

export const DAY = 86_400_000;
export const REAPPLY = 30 * DAY;
export const RELINK = 32 * DAY;

export const PARTNER_NEWS: Record<string, string> = {
  partner_eligible: "Your channel is now eligible to apply to the YouTube Partner Program",
  partner_accepted: "Congratulations! Your channel was accepted into the YouTube Partner Program. Choose how you want to earn.",
  partner_rejected: "Your channel wasn't accepted into the YouTube Partner Program. See what you can do next.",
};

export const videoEarns = (v: Record<string, unknown>) => v.partner === "partner" && (v.is_short ? v.shorts_terms_at : v.watch_terms_at) != null;
