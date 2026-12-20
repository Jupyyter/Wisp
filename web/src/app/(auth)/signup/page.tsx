import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { socialProviders } from "@/lib/env";
import { toPlanId } from "@/lib/plans";

export const metadata: Metadata = { title: "Create account" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <h1 className="title text-[2rem] text-fg">Create your account</h1>
      <p className="mb-7 mt-2.5 text-base leading-relaxed text-fg-2">Then make your first chatbot, or help manage the one you were invited to.</p>
      {/* The chosen plan comes from the URL (?plan=pro), and the Google/GitHub buttons from .env: both are read per request. */}
      <Suspense fallback={<AuthForm mode="signup" />}>
        <SignupForm searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function SignupForm({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  await connection();
  return <AuthForm mode="signup" plan={toPlanId(typeof sp.plan === "string" ? sp.plan : null)} providers={socialProviders()} />;
}
