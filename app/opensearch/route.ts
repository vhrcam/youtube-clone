import { BRAND } from "@/lib/brand";
import { origin } from "@/lib/origin";

export async function GET() {
  const base = await origin();
  const xml = `<?xml version="1.0" encoding="UTF-8"?><OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/"><ShortName>${BRAND}</ShortName><Description>Search for videos on ${BRAND}</Description><Tags>youtube video</Tags><Image height="16" width="16" type="image/vnd.microsoft.icon">${base}/favicon.ico</Image><Url type="text/html" template="${base}/results?search_query={searchTerms}"></Url><Query role="example" searchTerms="cat"></Query></OpenSearchDescription>`;
  return new Response(xml, { headers: { "Content-Type": "application/opensearchdescription+xml; charset=utf-8", "Cache-Control": "private, max-age=31536000" } });
}
