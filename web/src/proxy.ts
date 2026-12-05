import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth check: visitors without a session cookie are sent from the
 * dashboard to /login. Real authorization happens in the pages and route
 * handlers (requireContext), which is also why this never redirects the other
 * way: a cookie that exists but is no longer valid (database reset, expired
 * session) must still be able to reach /login, otherwise /login -> /app ->
 * /login would loop forever.
 */
export function proxy(request: NextRequest) {
  const hasSessionCookie =
    request.cookies.has("better-auth.session_token") ||
    request.cookies.has("__Secure-better-auth.session_token");
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/app") && !hasSessionCookie) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*"],
};
