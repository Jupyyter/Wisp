import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { ForgotPasswordForm } from "@/components/password-forms";
import { Notice } from "@/components/ui/input";
import { isMailConfigured } from "@/lib/mail";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="title text-[1.75rem] text-fg">Forgot your password?</h1>
      <p className="mb-7 mt-2 text-[15px] leading-relaxed text-fg-3">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <ForgotPasswordForm />
      <Suspense fallback={null}>
        <MailSetupHint />
      </Suspense>
    </>
  );
}

/** Tells the operator (in development) where the link goes when SMTP is not set up. */
async function MailSetupHint() {
  await connection(); // read configuration at request time, not at build time
  if (isMailConfigured() || process.env.NODE_ENV === "production") return null;
  return (
    <Notice tone="neutral" className="mt-5 text-xs">
      Email is not configured on this server, so the reset link is printed to the server log instead of being sent. Add the{" "}
      <code className="code-inline">SMTP_*</code> settings to <code className="code-inline">.env</code> to send real emails.
    </Notice>
  );
}
