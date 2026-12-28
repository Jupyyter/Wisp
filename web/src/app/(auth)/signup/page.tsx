import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { socialProviders } from "@/lib/env";
import { landing } from "@/lib/navigation";
import { currentPerson } from "@/lib/person";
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
  const plan = toPlanId(typeof sp.plan === "string" ? sp.plan : null);
  await connection();
  // Someone who is signed in already goes where the form would have led.
  if (await currentPerson()) redirect(landing(typeof sp.next === "string" ? sp.next : null, plan));
  return <AuthForm mode="signup" plan={plan} providers={socialProviders()} />;
}
