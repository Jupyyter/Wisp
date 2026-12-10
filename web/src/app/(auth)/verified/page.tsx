import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { isSafeNext } from "@/lib/navigation";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Confirm your email" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Where the link in a confirmation email lands. The confirmation itself has
 * already happened on the way here (and signed the person in); this page sends
 * them on into the app, or explains why the link didn't work.
 */
export default function VerifiedPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Outcome searchParams={searchParams} />
    </Suspense>
  );
}

async function Outcome({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  const next = typeof sp.next === "string" && isSafeNext(sp.next) ? sp.next : "/app";
  if (!error) redirect(next);

  const expired = /expired/i.test(error);
  return (
    <>
      <h1 className="title text-[1.75rem] text-fg">{expired ? "This link has expired" : "This link doesn't work"}</h1>
      <p className="mb-7 mt-2 text-[15px] leading-relaxed text-fg-3">
        {expired
          ? "Confirmation links work for 24 hours."
          : "It was already used, or it was copied incompletely."}{" "}
        Sign in with your email and password and we&apos;ll send you a new one.
      </p>
      <Link href="/login" className={buttonClass({ size: "lg", className: "w-full" })}>
        Sign in
      </Link>
    </>
  );
}
