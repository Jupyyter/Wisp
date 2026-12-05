import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/password-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight text-fg">Choose a new password</h1>
      <p className="mb-6 mt-1 text-sm text-fg-3">You&apos;ll be signed out on all devices and can sign in with the new password.</p>
      <ResetPasswordForm />
    </>
  );
}
