import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { socialProviders } from "@/lib/env";
import { landing } from "@/lib/navigation";
import { currentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "Sign in" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <h1 className="title mb-7 text-[2rem] text-fg">Sign in to Wisp</h1>
      {/* Which Google/GitHub buttons to show depends on .env, read when the page is requested. */}
      <Suspense fallback={<AuthForm mode="login" />}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function LoginForm({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams;
  await connection();
  // Nothing to do here for someone who is signed in already.
  if (await currentPerson()) redirect(landing(typeof next === "string" ? next : null));
  return <AuthForm mode="login" providers={socialProviders()} />;
}
