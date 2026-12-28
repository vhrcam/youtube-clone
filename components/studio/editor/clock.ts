export const FPS = 30;
const two = (n: number) => String(n).padStart(2, "0");

export function frameClock(t: number, seconds = false) {
  const frames = Math.round(Math.max(0, t) * FPS);
  const s = Math.floor(frames / FPS);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60);
  return `${seconds ? "" : h ? `${h}:${two(m % 60)}:` : `${m}:`}${two(seconds ? s : s % 60)}:${two(frames % FPS)}`;
}

export function parseFrameClock(text: string, seconds = false) {
  const parts = text.trim().split(":").map(Number);
  if (parts.length > 4 || parts.some((n) => !Number.isInteger(n) || n < 0)) return null;
  const frames = parts.length > (seconds ? 1 : 2) ? parts.pop()! : 0;
  return parts.reduce((total, n) => total * 60 + n, 0) + Math.min(frames, FPS - 1) / FPS;
}
