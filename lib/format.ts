const UNITS: [number, string][] = [
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
];

function short(n: number, digits: number) {
  for (const [size, unit] of UNITS) {
    if (n < size) continue;
    const value = n / size;
    const decimals = Math.max(0, digits - String(Math.floor(value)).length);
    const cut = Math.floor(value * 10 ** decimals) / 10 ** decimals;
    return `${decimals ? cut.toFixed(decimals).replace(/\.?0+$/, "") : cut}${unit}`;
  }
  return String(n);
}

export const formatCount = (n: number) => short(n, 2);

export function formatViews(n: number) {
  if (!n) return "No views";
  return n === 1 ? "1 view" : `${formatCount(n)} views`;
}

export const formatFullViews = (n: number) => (n === 1 ? "1 view" : `${n.toLocaleString("en-US")} views`);

export function formatSubscribers(n: number) {
  if (!n) return "No subscribers";
  return n === 1 ? "1 subscriber" : `${short(n, 3)} subscribers`;
}

const STEPS: [number, string][] = [
  [365 * 86_400_000, "year"],
  [30 * 86_400_000, "month"],
  [7 * 86_400_000, "week"],
  [86_400_000, "day"],
  [3_600_000, "hour"],
  [60_000, "minute"],
  [1000, "second"],
];

export function formatAgo(ms: number, now: number) {
  const diff = Math.max(0, now - ms);
  for (const [size, unit] of STEPS) {
    const n = Math.floor(diff / size);
    if (n >= 1) return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  }
  return "0 seconds ago";
}

export function formatDuration(sec: number) {
  const total = Math.max(0, Math.floor(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const midnight = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);

export function formatUpdated(ms: number, now: number) {
  const days = Math.max(0, Math.round((midnight(now) - midnight(ms)) / 86_400_000));
  return days > 7 ? null : `Updated ${days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}`;
}

const SHORT: [number, string][] = [
  [365 * 86_400_000, "y"],
  [30 * 86_400_000, "mo"],
  [7 * 86_400_000, "w"],
  [86_400_000, "d"],
  [3_600_000, "h"],
  [60_000, "m"],
  [1000, "s"],
];

export function formatAgoShort(ms: number, now: number) {
  const diff = Math.max(0, now - ms);
  for (const [size, unit] of SHORT) {
    const n = Math.floor(diff / size);
    if (n >= (unit === "w" ? 2 : 1)) return `${n}${unit} ago`;
  }
  return "0s ago";
}

export const formatPrice = (price: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(price);
