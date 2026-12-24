function offsetOf(zone: string, at: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) - Math.floor(at / 60_000) * 60_000;
}

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export type ZonedTime = { date: string; time: string; zone: string };

export function toZoned(at: number, zone: string): ZonedTime {
  const wall = new Date(at + offsetOf(zone, at)).toISOString();
  return { date: wall.slice(0, 10), time: wall.slice(11, 16), zone };
}

export function fromZoned({ date, time, zone }: ZonedTime) {
  const wall = Date.parse(`${date}T${time}:00Z`);
  if (Number.isNaN(wall)) return null;
  const guess = wall - offsetOf(zone, wall);
  return wall - offsetOf(zone, guess);
}

export function zoneOptions(at: number) {
  const local = localZone();
  return [...new Set([local, "UTC", ...Intl.supportedValuesOf("timeZone")])]
    .map((zone) => {
      const offset = offsetOf(zone, at) / 60_000;
      const size = Math.abs(offset);
      const hours = `${offset < 0 ? "-" : "+"}${String(Math.floor(size / 60)).padStart(2, "0")}:${String(size % 60).padStart(2, "0")}`;
      return { zone, offset, label: `(GMT${hours}) ${zone.split("/").slice(1).reverse().join(", ").replaceAll("_", " ") || zone}` };
    })
    .sort((a, b) => a.offset - b.offset || a.label.localeCompare(b.label));
}
