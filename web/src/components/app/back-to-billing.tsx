"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { accountIsBehind } from "@/components/app/account-store";

/**
 * "← Billing" on the Plans page. Coming from the account popup, it does what
 * the browser's Back button does: the same page, with the popup open on
 * Billing. Someone who arrived another way gets the popup over their chatbots.
 */
export function BackToBilling({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <Link
      href="/app?account=billing"
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || !accountIsBehind()) return;
        e.preventDefault();
        router.back();
      }}
    >
      <ArrowLeft className="size-[18px]" strokeWidth={2.25} /> Billing
    </Link>
  );
}
