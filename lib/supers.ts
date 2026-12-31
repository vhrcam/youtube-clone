import { formatPrice } from "./format";

export type SuperTier = { min: number; header: string; body: string; text: string; name: string; chars: number; pin: number };

const MIN = 60_000;
const DARK = { text: "#ffffff", name: "rgba(255,255,255,0.7)" };
const LIGHT = { text: "rgba(0,0,0,0.87)", name: "rgba(0,0,0,0.54)" };

export const SUPER_CHAT_TIERS: SuperTier[] = [
  { min: 100, header: "#1565c0", body: "#1565c0", ...DARK, chars: 0, pin: 0 },
  { min: 200, header: "#00b8d4", body: "#00e5ff", ...LIGHT, chars: 50, pin: 0 },
  { min: 500, header: "#00bfa5", body: "#1de9b6", ...LIGHT, chars: 150, pin: 2 * MIN },
  { min: 1000, header: "#ffb300", body: "#ffca28", ...LIGHT, chars: 200, pin: 5 * MIN },
  { min: 2000, header: "#e65100", body: "#f57c00", ...DARK, chars: 225, pin: 10 * MIN },
  { min: 5000, header: "#c2185b", body: "#e91e63", ...DARK, chars: 250, pin: 30 * MIN },
  { min: 10000, header: "#d00000", body: "#e62117", ...DARK, chars: 270, pin: 60 * MIN },
  { min: 20000, header: "#d00000", body: "#e62117", ...DARK, chars: 290, pin: 120 * MIN },
  { min: 30000, header: "#d00000", body: "#e62117", ...DARK, chars: 310, pin: 180 * MIN },
  { min: 40000, header: "#d00000", body: "#e62117", ...DARK, chars: 330, pin: 240 * MIN },
  { min: 50000, header: "#d00000", body: "#e62117", ...DARK, chars: 350, pin: 300 * MIN },
];

const NEW_MEMBER = { header: "#0b8043", body: "#0f9d58", text: DARK.text, pin: 5 * MIN };

export const SUPER_MIN = 100;
export const SUPER_MAX = 50000;
export const SUPER_THANKS = [199, 499, 999, 4999];
export const CREATOR_SHARE = 0.7;
export const LEVEL_PRICES = [99, 199, 299, 399, 499, 599, 799, 999, 1499, 1999, 2499, 4999, 9999];

export const superTier = (cents: number) => SUPER_CHAT_TIERS.findLast((t) => cents >= t.min) ?? SUPER_CHAT_TIERS[0];

type Pinnable = { kind?: string; amount?: number; milestone?: unknown; gift?: unknown; giftedBy?: string };
export const isNewMember = (m: Pinnable) => m.kind === "member" && !m.milestone && !m.gift && !m.giftedBy;
export const pinnedAs = (m: Pinnable) => (isNewMember(m) ? NEW_MEMBER : superTier(m.amount ?? 0));

export const formatMoney = (cents: number, currency = "USD") => formatPrice(cents / 100, currency);
