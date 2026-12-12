import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  if (req.cookies.has("session")) return NextResponse.next();
  const signin = new URL("/signin", req.url);
  signin.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(signin);
}

export const config = {
  matcher: ["/studio/:path*"],
};
