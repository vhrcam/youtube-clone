const COLORS: Record<string, string> = {
  "0": "#2ba640",
  "1": "#1e88e5",
  "2": "#8e24aa",
  "6": "#d81b60",
  "12": "#fb8c00",
  "24": "#e53935",
  "36": "#00acc1",
  "48": "#6d4c41",
  "60": "#fdd835",
};

const STAR = "M8 3.6l1.23 3.1 3.34.22-2.57 2.13.82 3.23L8 10.5l-2.82 1.78.82-3.23-2.57-2.13 3.34-.22z";

export async function GET(_req: Request, ctx: RouteContext<"/media/badge/[tier]">) {
  const { tier } = await ctx.params;
  const color = COLORS[tier.replace(/\.svg$/, "")];
  if (!color) return new Response("Not found", { status: 404 });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" fill="${color}"/><path d="${STAR}" fill="#fff"/></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=31536000, immutable" } });
}
