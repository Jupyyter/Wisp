import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { socialProviders } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="title mb-7 text-[2rem] text-fg">Sign in to Wisp</h1>
      {/* Which Google/GitHub buttons to show depends on .env, read when the page is requested. */}
      <Suspense fallback={<AuthForm mode="login" />}>
        <LoginForm />
      </Suspense>
    </>
  );
}

async function LoginForm() {
  await connection();
  return <AuthForm mode="login" providers={socialProviders()} />;
}
