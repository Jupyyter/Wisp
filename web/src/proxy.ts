import { NextResponse, type NextRequest } from "next/server";

/*
 * Old addresses. Until December 2026 chatbots were inside "projects", which
 * had a list of their own and a Settings section with these pages in it.
 */
const SETTINGS = new Map([["general", "assistant"], ["members", "managers"]]);
const SECTIONS = new Map([["sources", "knowledge"], ["conversations", "inbox"]]);

/** Where an old address leads now; null for one that is still in use. Takes the parts after /app. */
function moved([first, second, third, ...rest]: string[]): { path: string; params?: Record<string, string> } | null {
  switch (first) {
    case "projects":
      return { path: "/app" };
    case "new":
      return { path: "/app", params: { new: "chatbot" } };
    case "account":
      return { path: "/app", params: { account: "profile" } };
    case "billing":
      return { path: "/app", params: { account: "billing" } };
    // A page without saying whose: the chatbot opened last (see app/(home)/page.tsx).
    case "settings":
      return { path: "/app", params: { to: SETTINGS.get(second) ?? second ?? "assistant" } };
    case "sources":
    case "conversations":
    case "playground":
      return { path: "/app", params: { to: [SECTIONS.get(first) ?? first, second].filter(Boolean).join("/") } };
  }
  if (second !== "settings") return null;
  if (third === "billing") return { path: `/app/${first}/inbox`, params: { account: "billing" } };
  return { path: ["/app", first, SETTINGS.get(third) ?? third ?? "assistant", ...rest].join("/") };
}

/**
 * Runs before every /app page.
 *
 * Optimistic auth check: visitors without a session cookie are sent to
 * /login. Real authorization happens in the pages and route handlers, which
 * is also why this never redirects the other way: a cookie that exists but is
 * no longer valid (database reset, expired session) must still be able to
 * reach /login, otherwise /login -> /app -> /login would loop forever.
 *
 * It also forwards old links.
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

  const now = moved(pathname.split("/").slice(2).filter(Boolean));
  if (!now) return NextResponse.next();
  const url = new URL(now.path, request.url);
  request.nextUrl.searchParams.forEach((value, key) => url.searchParams.set(key, value));
  for (const [key, value] of Object.entries(now.params ?? {})) url.searchParams.set(key, value);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/app/:path*"],
};
