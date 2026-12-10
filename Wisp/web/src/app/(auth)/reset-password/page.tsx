import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/password-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="title text-[1.75rem] text-fg">Choose a new password</h1>
      <p className="mb-7 mt-2 text-[15px] leading-relaxed text-fg-3">You&apos;ll be signed out on all devices and can sign in with the new password.</p>
      <ResetPasswordForm />
    </>
  );
}
