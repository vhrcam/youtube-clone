import { access } from "@/lib/access";
import { askedReport, getReport, specialReport } from "@/lib/insights";
import { CENTS, dimensionName, type Metric, METRICS, SPECIALS } from "@/lib/insightTypes";

const quote = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
const label = (value: string) => quote(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

function number(metric: Metric, value: number | null | undefined) {
  if (value == null) return "";
  return String(Math.round((CENTS.includes(metric) ? value / 100 : value) * 10_000) / 10_000);
}

const UNITS: Partial<Record<Metric, string>> = { average: " (seconds)", listAverage: " (seconds)", percentage: " (%)", ctr: " (%)", ...Object.fromEntries(CENTS.map((m) => [m, " (USD)"])) };

export async function GET(request: Request) {
  const me = await access("view");
  if (!me) return new Response(null, { status: 403 });
  const { q } = await askedReport(me.channel.id, me.ownerId, Object.fromEntries(new URL(request.url).searchParams));
  const now = Date.now();
  const lines: string[][] = [];
  if (q.special) {
    const report = await specialReport(me.channel.id, q, q.special, now);
    lines.push([q.special === "demographics" ? "Viewer age" : "Content", ...report.columns.map(quote)]);
    for (const r of report.rows) lines.push([label(r.label), ...r.cells.map(quote)]);
  } else {
    const report = await getReport(me.channel.id, q, now);
    const heads = q.columns.flatMap((m) => {
      const name = `${METRICS[m].label}${UNITS[m] ?? ""}`;
      return report.beforeText ? [name, `${name} (comparison)`] : [name];
    });
    const cells = (values: (typeof report.rows)[number]["values"], before?: typeof values | null) => q.columns.flatMap((m) => (report.beforeText ? [number(m, values[m]), number(m, before?.[m])] : [number(m, values[m])]));
    lines.push([dimensionName(q), ...(q.by === "content" ? ["Video ID"] : []), ...heads.map(quote)]);
    lines.push(["Total", ...(q.by === "content" ? [""] : []), ...cells(report.total.values, report.total.before)]);
    for (const r of report.rows) lines.push([label(q.by === "date" ? r.key : r.label), ...(q.by === "content" ? [r.key] : []), ...cells(r.values, r.before)]);
  }
  const name = `${q.special ? SPECIALS[q.special] : dimensionName(q)} ${q.period.replace("..", "_")} ${me.channel.name}.csv`;
  return new Response(`\uFEFF${lines.map((l) => l.join(",")).join("\r\n")}\r\n`, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`, "cache-control": "private, no-store" },
  });
}
