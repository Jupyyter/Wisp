"use client";

import Link from "next/link";
import { reloadTo } from "@/lib/navigation";
import { useState, useSyncExternalStore } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input, Notice } from "@/components/ui/input";

function BackToLogin() {
  return (
    <Link href="/login" className="-ml-3 mt-5 inline-flex h-10 items-center gap-2 rounded-xl px-3 text-[15px] font-[580] text-fg-2 transition-colors hover:bg-surface-3 hover:text-fg">
      <ArrowLeft className="size-4" /> Back to sign in
    </Link>
  );
}

export function ForgotPasswordForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    const res = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setLoading(false);
    if (res.error) {
      setError(res.error.message ?? "Could not send the email. Please try again.");
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div>
        <div className="flex items-start gap-3 rounded-2xl bg-ok-soft p-4">
          <MailCheck className="mt-0.5 size-5 shrink-0 text-ok" />
          <div className="text-[15px] leading-relaxed text-fg-2">
            If an account exists for <strong className="text-fg">{sentTo}</strong>, a reset link is on its way. It expires in 60 minutes. Check your spam
            folder if you don&apos;t see it.
          </div>
        </div>
        <button onClick={() => setSentTo(null)} className="mt-4 text-[15px] font-[600] text-brand-text underline decoration-brand-line decoration-2 underline-offset-4 hover:decoration-brand-text">
          Use a different email
        </button>
        <div>
          <BackToLogin />
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" placeholder="you@company.com" />
      </Field>
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}
      <Button type="submit" size="lg" className="w-full" loading={loading}>
        Send reset link
      </Button>
      <BackToLogin />
    </form>
  );
}

/** Reads ?token= / ?error= from the URL on the client (keeps the page itself static). */
function useResetParams() {
  const search = useSyncExternalStore(
    () => () => {},
    () => window.location.search,
    () => null,
  );
  if (search === null) return { ready: false, token: "", invalid: false };
  const params = new URLSearchParams(search);
  const token = params.get("token") ?? "";
  return { ready: true, token, invalid: params.has("error") || !token };
}

export function ResetPasswordForm() {
  const { ready, token, invalid } = useResetParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!ready) return <div className="h-40 animate-pulse rounded-2xl bg-surface-2" />;

  if (invalid) {
    return (
      <div>
        <Notice tone="danger">This reset link is invalid or has expired. Request a new one: links work once and last 60 minutes.</Notice>
        <Link href="/forgot-password" className={buttonClass({ size: "lg", className: "mt-5 w-full" })}>
          Request a new link
        </Link>
        <BackToLogin />
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setLoading(true);
    const res = await authClient.resetPassword({ newPassword: password, token });
    setLoading(false);
    if (res.error) {
      setError(
        res.error.code === "INVALID_TOKEN"
          ? "This reset link is invalid or has expired. Request a new one."
          : (res.error.message ?? "Could not update the password. Please try again."),
      );
      return;
    }
    // Every session was revoked by the reset: start the sign-in page from a clean slate.
    reloadTo("/login?reset=done");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="New password" hint="At least 8 characters.">
        <Input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="••••••••" />
      </Field>
      <Field label="Repeat new password">
        <Input name="confirm" type="password" required minLength={8} autoComplete="new-password" placeholder="••••••••" />
      </Field>
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}
      <Button type="submit" size="lg" className="w-full" loading={loading}>
        Update password
      </Button>
      <BackToLogin />
    </form>
  );
}
