import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { toPlanId } from "@/lib/plans";

export const metadata: Metadata = { title: "Create account" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <h1 className="title text-[1.75rem] text-fg">Create your workspace</h1>
      <p className="mb-7 mt-2 text-[15px] leading-relaxed text-fg-3">A bot is created for you the moment you sign up.</p>
      {/* The chosen plan comes from the URL (?plan=pro), which is request data. */}
      <Suspense fallback={<AuthForm mode="signup" />}>
        <SignupForm searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function SignupForm({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return <AuthForm mode="signup" plan={toPlanId(typeof sp.plan === "string" ? sp.plan : null)} />;
}
