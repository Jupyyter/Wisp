import { NextResponse, type NextRequest } from "next/server";

/** Same name as LAST_PROJECT_COOKIE in lib/projects.ts (that module is server-only, so it isn't imported here). */
const LAST_PROJECT_COOKIE = "wisp.project";

/** /app/… pages that are not a project. */
const ACCOUNT_PAGES = new Set(["new", "projects", "plans"]);

/** Addresses from before projects existed, and where they live now inside a project. */
const LEGACY: Record<string, string> = {
  sources: "knowledge",
  conversations: "inbox",
  playground: "playground",
  settings: "settings",
};

/** Old account pages. They are tabs of the account popup now, opened over the last project. */
const ACCOUNT_TABS: Record<string, string> = {
  account: "profile",
  billing: "billing",
};

/**
 * Runs before every /app page.
 *
 * Optimistic auth check: visitors without a session cookie are sent to
 * /login. Real authorization happens in the pages and route handlers, which
 * is also why this never redirects the other way: a cookie that exists but is
 * no longer valid (database reset, expired session) must still be able to
 * reach /login, otherwise /login -> /app -> /login would loop forever.
 *
 * It also remembers the project being opened (so /app can return to it) and
 * forwards old links such as /app/conversations/<id> into the current project,
 * and /app/account or /app/billing to the account popup.
 */
export function proxy(request: NextRequest) {
  const hasSessionCookie =
    request.cookies.has("better-auth.session_token") || request.cookies.has("__Secure-better-auth.session_token");
  const { pathname, search } = request.nextUrl;

  if (!hasSessionCookie) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  const [, , first, ...rest] = pathname.split("/"); // "", "app", first, …
  if (first && Object.hasOwn(ACCOUNT_TABS, first)) {
    const url = new URL("/app", request.url);
    request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));
    url.searchParams.set("account", ACCOUNT_TABS[first]);
    return NextResponse.redirect(url);
  }
  if (first && Object.hasOwn(LEGACY, first)) {
    const url = new URL("/app", request.url);
    request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));
    url.searchParams.set("to", [LEGACY[first], ...rest].join("/"));
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();
  if (first && !ACCOUNT_PAGES.has(first) && request.cookies.get(LAST_PROJECT_COOKIE)?.value !== first) {
    response.cookies.set(LAST_PROJECT_COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  }
  return response;
}

export const config = {
  matcher: ["/app/:path*"],
};
