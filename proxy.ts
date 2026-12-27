import { NextResponse, type NextRequest } from "next/server";
import { destination } from "@/lib/leave";

export function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === "/redirect") {
    const url = destination(req.nextUrl.searchParams.get("q"));
    return url && req.headers.get("sec-fetch-site") === "same-origin" ? NextResponse.redirect(url) : NextResponse.next();
  }
  if (req.cookies.has("session")) return NextResponse.next();
  const signin = new URL("/signin", req.url);
  signin.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(signin);
}

export const config = {
  matcher: ["/studio/:path*", "/redirect"],
};
