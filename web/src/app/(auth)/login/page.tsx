import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="title text-[1.75rem] text-fg">Welcome back</h1>
      <p className="mb-7 mt-2 text-[15px] leading-relaxed text-fg-3">Sign in to your workspace.</p>
      <AuthForm mode="login" />
    </>
  );
}
