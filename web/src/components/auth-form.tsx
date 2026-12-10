"use client";

import Link from "next/link";
import { MailCheck } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SOCIAL_LABEL, SocialButtons, type SocialProviderId } from "@/components/social-buttons";
import { authClient } from "@/lib/auth-client";
import { isSafeNext, reloadTo } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Notice } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import type { PlanId } from "@/lib/plans";

/** What went wrong when Google or GitHub sent the browser back with ?error=…, in plain words. */
function oauthErrorText(code: string, via: SocialProviderId | null) {
  const name = via ? SOCIAL_LABEL[via] : "the provider";
  switch (code.toLowerCase()) {
    case "access_denied":
      return `Sign-in with ${name} was cancelled.`;
    case "account_not_linked":
    case "unable_to_link_account":
      return `A Wisp account with this email already exists. Sign in with its password, then connect ${name} under Your account.`;
    case "email_not_found":
      return `${name} didn't share an email address. Make one public (or verified) in your ${name} settings and try again.`;
    case "state_mismatch":
    case "please_restart_the_process":
    case "state_not_found":
      return `The ${name} sign-in took too long or was opened in another tab. Please start it again.`;
    default:
      return `Sign-in with ${name} didn't finish. Please try again.`;
  }
}

const noop = () => () => {};

/** ?next=/app/… (or /invite/…) from the address bar (read after hydration; empty on the server). */
function useNextParam() {
  const search = useSyncExternalStore(
    noop,
    () => window.location.search,
    () => "",
  );
  const next = new URLSearchParams(search).get("next");
  return isSafeNext(next) ? next : null;
}

export function AuthForm({ mode, plan = "free", providers = [] }: { mode: "login" | "signup"; plan?: PlanId; providers?: SocialProviderId[] }) {
  const nextParam = useNextParam();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Not an error: the account just needs its email confirmed. */
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  /** Address a confirmation link was just sent to (after sign-up). */
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "login") return;
    const params = new URLSearchParams(window.location.search);
    // The dashboard sent us here: any session cookie is stale, so drop it
    // instead of carrying a dead token around.
    if (params.get("reason") === "signed-out") authClient.signOut().catch(() => {});
    if (params.get("reset") === "done") toast.success("Password updated", "Sign in with your new password.");
  }, [mode]);

  // Google or GitHub sent the browser back with an error (?error=…&via=google).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    if (!code) return;
    const via = params.get("via");
    // Shown once: a reload or a shared link shouldn't repeat it.
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL, which only exists in the browser
    setError(oauthErrorText(code, via === "google" || via === "github" ? via : null));
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setUnconfirmed(null);
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();

    const target = landing();
    // Where the confirmation link in the email leads once it has been opened.
    const callbackURL = confirmUrl(target);

    const res =
      mode === "signup"
        ? await authClient.signUp.email({ email, password, name, callbackURL })
        : await authClient.signIn.email({ email, password, callbackURL });

    if (res.error) {
      setLoading(false);
      if (res.error.code === "EMAIL_NOT_VERIFIED") {
        setUnconfirmed(email);
        return;
      }
      const message = res.error.message ?? "";
      setError(
        res.error.status === 403 && /origin/i.test(message)
            ? `The server does not accept sign-ins from ${window.location.origin}. Set APP_URL in .env to this address and restart.`
            : message || "Something went wrong. Please try again.",
      );
      return;
    }

    if (mode === "signup" && !res.data?.token) {
      // The account exists but can't be used until the email is confirmed.
      setLoading(false);
      setSentTo(email);
      return;
    }
    // A full page load: nothing rendered before signing in carries over.
    reloadTo(target);
  }

  /** Where to go once signed in: back to the invite (or page) that sent the person here, else into the app. */
  function landing() {
    if (nextParam) return nextParam;
    // Someone who picked Pro on the pricing page lands on the Billing tab of the account popup, with Pro ready to confirm.
    if (mode === "signup" && plan === "pro") return "/app?account=billing&plan=pro";
    return "/app";
  }

  const joining = nextParam?.startsWith("/invite/") ?? false;

  if (sentTo) return <CheckInbox email={sentTo} callbackURL={confirmUrl(landing())} joining={joining} onBack={() => setSentTo(null)} />;

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {joining && (
        <Notice tone="info" className="text-[13px]">
          {mode === "signup"
            ? "Create your account, confirm your email, and you'll be taken back to your invite to join the project."
            : "Sign in and you'll be taken back to your invite to join the project."}
        </Notice>
      )}
      {!joining && mode === "signup" && plan === "pro" && (
        <Notice tone="info" className="text-[13px]">
          You picked <strong>Pro</strong>. Create your account first — you&apos;ll confirm the plan right after.
        </Notice>
      )}
      <SocialButtons
        providers={providers}
        // The next page is read in the browser; Google and GitHub accounts arrive already confirmed.
        callbackURL={landing()}
        newUserCallbackURL={nextParam ?? (plan === "pro" ? "/app?account=billing&plan=pro" : "/app")}
        errorPath={mode === "signup" ? "/signup" : "/login"}
        disabled={loading}
        onError={setError}
      />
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
      {unconfirmed && (
        <Notice tone="info" role="alert">
          <strong className="font-[600]">Confirm your email first.</strong> We&apos;ve sent a new link to {unconfirmed}. Open it to finish signing in.
        </Notice>
      )}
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
            <Link href={nextParam ? `/login?next=${encodeURIComponent(nextParam)}` : "/login"} className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Wisp?{" "}
            <Link href={nextParam ? `/signup?next=${encodeURIComponent(nextParam)}` : "/signup"} className="font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
              Create an account
            </Link>
          </>
        )}
      </p>
    </form>
  );
}

/** The page a confirmation link lands on, carrying where to go afterwards. */
function confirmUrl(next: string) {
  return `/verified?next=${encodeURIComponent(next)}`;
}

/** Shown after sign-up: the account waits for the link in the email. */
function CheckInbox({ email, callbackURL, joining, onBack }: { email: string; callbackURL: string; joining: boolean; onBack: () => void }) {
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState(false);

  async function resend() {
    setSending(true);
    const res = await authClient.sendVerificationEmail({ email, callbackURL });
    setSending(false);
    if (res.error) toast.error("Couldn't send the email", res.error.message ?? "Please try again in a moment.");
    else {
      setResent(true);
      toast.success("Sent again", `A new link is on its way to ${email}.`);
    }
  }

  return (
    <div className="space-y-5" role="status">
      <span className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand-text">
        <MailCheck className="size-5" strokeWidth={1.75} />
      </span>
      <div>
        <h2 className="text-lg font-[600] text-fg">Check your inbox</h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-fg-3">
          We sent a confirmation link to <strong className="font-[600] text-fg">{email}</strong>. Open it to finish creating your account
          {joining ? " and join the project" : ""}; it works for 24 hours.
        </p>
      </div>
      <p className="text-sm leading-relaxed text-fg-3">Nothing there after a minute? Look in spam, or send it again.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={resend} loading={sending} disabled={resent}>
          {resent ? "Sent" : "Send it again"}
        </Button>
        <button type="button" onClick={onBack} className="text-sm font-[550] text-brand-text underline decoration-brand-line underline-offset-4 hover:decoration-brand-text">
          Use a different email
        </button>
      </div>
    </div>
  );
}
