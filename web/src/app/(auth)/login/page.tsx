import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight text-fg">Welcome back</h1>
      <p className="mb-6 mt-1 text-sm text-fg-3">Sign in to your workspace.</p>
      <AuthForm mode="login" />
    </>
  );
}
