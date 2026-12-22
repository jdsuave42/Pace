import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { MLB_LOCKED } from "@/lib/launch";

export function middleware(request: NextRequest) {
  if (!MLB_LOCKED) return NextResponse.next();
  const { pathname } = request.nextUrl;
  if (pathname === "/mlb") return NextResponse.next();
  if (pathname.startsWith("/mlb/") || pathname.startsWith("/player/mlb")) {
    const url = request.nextUrl.clone();
    url.pathname = "/mlb";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/mlb", "/mlb/:path*", "/player/mlb/:path*"],
};
