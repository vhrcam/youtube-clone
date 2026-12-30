export const TIMEOUTS = [10, 60, 300, 600, 1800, 86_400];

export function timeoutLabel(seconds: number) {
  const [n, unit] = seconds < 60 ? [seconds, "second"] : seconds <= 3600 ? [Math.ceil(seconds / 60), "minute"] : [Math.ceil(seconds / 3600), "hour"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}
