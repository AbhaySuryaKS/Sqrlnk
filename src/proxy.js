import { NextResponse } from "next/server";
import { RESERVED_SLUGS_FALLBACK } from "@/lib/validators";

const SKIP_PREFIXES = ["/_next", "/api/", "/favicon.ico", "/robots.txt", "/sitemap.xml"];

export function proxy(request) {
  const { pathname, search } = request.nextUrl;

  if (
    pathname === "/" ||
    SKIP_PREFIXES.some((p) => pathname.startsWith(p))
  ) {
    return NextResponse.next();
  }

  // Only match single-segment paths like /my-slug or /my-slug+
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length !== 1) {
    return NextResponse.next();
  }

  const rawSegment = decodeURIComponent(segments[0]);

  // Ignore static files with extensions unless it's explicitly a short link? Usually assets have dots.
  if (/\.(png|jpg|jpeg|gif|svg|ico|webp|css|js|map|json|woff2?|txt|xml)$/i.test(rawSegment)) {
    return NextResponse.next();
  }

  // Handle /:slug+ safe preview mode
  if (rawSegment.endsWith("+")) {
    const cleanSlug = rawSegment.slice(0, -1).toLowerCase();
    if (!cleanSlug || RESERVED_SLUGS_FALLBACK.has(cleanSlug)) {
      return NextResponse.next();
    }
    const url = request.nextUrl.clone();
    url.pathname = `/preview/${encodeURIComponent(cleanSlug)}`;
    return NextResponse.rewrite(url);
  }

  const lower = rawSegment.toLowerCase();
  if (RESERVED_SLUGS_FALLBACK.has(lower)) {
    return NextResponse.next();
  }

  // Rewrite /:slug to genuine HTTP 302 redirect route handler
  const url = request.nextUrl.clone();
  url.pathname = `/api/redirect/${encodeURIComponent(lower)}`;
  url.search = search;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
