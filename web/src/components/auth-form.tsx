"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Field, Input, Notice } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import type { PlanId } from "@/lib/plans";

export function AuthForm({ mode, plan = "free" }: { mode: "login" | "signup"; plan?: PlanId }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "login") return;
    const params = new URLSearchParams(window.location.search);
    // The dashboard sent us here: any session cookie is stale, so drop it
    // instead of carrying a dead token around.
    if (params.get("reason") === "signed-out") authClient.signOut().catch(() => {});
    if (params.get("reset") === "done") toast.success("Password updated", "Sign in with your new password.");
  }, [mode]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();

    const res =
      mode === "signup"
        ? await authClient.signUp.email({ email, password, name })
        : await authClient.signIn.email({ email, password });

    if (res.error) {
      setLoading(false);
      const message = res.error.message ?? "";
      setError(
        res.error.status === 403 && /origin/i.test(message)
          ? `The server does not accept sign-ins from ${window.location.origin}. Set APP_URL in .env to this address and restart.`
          : message || "Something went wrong. Please try again.",
      );
      return;
    }

    let target = "/app";
    if (mode === "signup" && plan === "pro") {
      target = "/app/billing?adjust=pro";
    } else if (mode === "login") {
      const next = new URLSearchParams(window.location.search).get("next");
      if (next && next.startsWith("/app")) target = next;
    }
    router.push(target);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {mode === "signup" && plan === "pro" && (
        <Notice tone="info" className="text-[13px]">
          You picked <strong>Pro</strong>. Create your account first — you&apos;ll confirm the plan on the next screen.
        </Notice>
      )}
      {mode === "signup" && (
        <Field label="Your name">
          <Input name="name" required autoComplete="name" placeholder="Ada Lovelace" />
        </Field>
      )}
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" placeholder="you@company.com" />
      </Field>
      <Field
        label="Password"
        hint={mode === "signup" ? "At least 8 characters." : undefined}
        action={
          mode === "login" ? (
            <Link href="/forgot-password" className="text-[13px] font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
              Forgot password?
            </Link>
          ) : undefined
        }
      >
        <Input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          placeholder="••••••••"
        />
      </Field>
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}
      <Button type="submit" size="lg" className="w-full" loading={loading}>
        {mode === "signup" ? "Create account" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-fg-3">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Wisp?{" "}
            <Link href="/signup" className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
              Create an account
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
