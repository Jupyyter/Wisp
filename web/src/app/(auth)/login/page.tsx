import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { socialProviders } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="title text-[1.75rem] text-fg">Welcome back</h1>
      <p className="mb-7 mt-2 text-[15px] leading-relaxed text-fg-3">Sign in to get back to your projects.</p>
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
