"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, KeyRound, Pencil } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Avatar } from "@/components/app/user-menu";
import { SOCIAL_LABEL, SocialIcon, type SocialProviderId } from "@/components/social-buttons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

type Props = {
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  hasPassword: boolean;
  /** Providers already connected to this account (accountId = the row to remove on disconnect). */
  connected: { provider: SocialProviderId; accountId: string }[];
  /** Providers configured on this server (can be connected). */
  available: SocialProviderId[];
  /** Result of a connect attempt that just redirected back here. */
  flash?: { connected?: string | null; error?: string | null } | null;
};

function connectErrorText(code: string) {
  switch (code) {
    case "account_already_linked_to_different_user":
      return "That account is already connected to a different Wisp account.";
    case "access_denied":
      return "The request was cancelled.";
    case "email_doesn't_match":
      return "That account uses a different email address.";
    default:
      return "The account could not be connected. Please try again.";
  }
}

/** Settings → Account: display name and the ways this person can sign in. */
export function AccountCard({ name, email, emailVerified, image, hasPassword, connected, available, flash }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const flashed = useRef(false);

  useEffect(() => {
    if (!flash || flashed.current) return;
    if (!flash.connected && !flash.error) return;
    flashed.current = true;
    if (flash.error) toast.error("Not connected", connectErrorText(flash.error));
    else if (flash.connected === "google" || flash.connected === "github") {
      toast.success(`${SOCIAL_LABEL[flash.connected]} connected`, "You can now sign in with it.");
    }
    router.replace("/app/settings"); // drop the one-time query string
  }, [flash, router]);

  useEffect(() => {
    const reset = () => setBusy(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const methodCount = (hasPassword ? 1 : 0) + connected.length;
  const providers = [...new Set([...available, ...connected.map((c) => c.provider)])];

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const next = draft.trim();
    if (!next || next === name) {
      setEditing(false);
      setDraft(name);
      return;
    }
    setSaving(true);
    const res = await authClient.updateUser({ name: next });
    setSaving(false);
    if (res.error) {
      toast.error("Could not update your name", res.error.message);
      return;
    }
    setEditing(false);
    toast.success("Name updated");
    router.refresh();
  }

  async function connect(provider: SocialProviderId) {
    setBusy(provider);
    const res = await authClient.linkSocial({
      provider,
      callbackURL: `/app/settings?connected=${provider}`,
      errorCallbackURL: "/app/settings?connect=failed",
    });
    if (res.error) {
      setBusy(null);
      toast.error(`Could not connect ${SOCIAL_LABEL[provider]}`, res.error.message);
    }
  }

  async function disconnect(provider: SocialProviderId, accountId: string) {
    setBusy(provider);
    const res = await authClient.unlinkAccount({ accountId });
    setBusy(null);
    if (res.error) {
      toast.error(
        `Could not disconnect ${SOCIAL_LABEL[provider]}`,
        res.error.code === "SESSION_NOT_FRESH"
          ? "For your security this needs a recent sign-in. Sign out, sign back in and try again."
          : res.error.message,
      );
      return;
    }
    toast.success(`${SOCIAL_LABEL[provider]} disconnected`);
    router.refresh();
  }

  async function sendPasswordLink() {
    setBusy("password");
    const res = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setBusy(null);
    if (res.error) {
      toast.error("Could not send the email", res.error.message);
      return;
    }
    toast.success("Check your inbox", `We sent a link to ${email} to ${hasPassword ? "change" : "set"} your password.`);
  }

  const row = "flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Avatar name={name} image={image} className="size-11 text-base" />
        <div className="min-w-0 flex-1">
          {editing ? (
            <form onSubmit={saveName} className="flex items-center gap-2">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={60}
                required
                autoFocus
                aria-label="Display name"
                className="h-8"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setEditing(false);
                    setDraft(name);
                  }
                }}
              />
              <Button type="submit" size="sm" loading={saving}>
                Save
              </Button>
            </form>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-medium text-fg" data-account-name>
                {name}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDraft(name);
                  setEditing(true);
                }}
                aria-label="Edit display name"
                className="rounded-md p-1 text-fg-4 transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <Pencil className="size-3.5" />
              </button>
            </div>
          )}
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-3">
            <span className="truncate">{email}</span>
            {emailVerified && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-ok-text" title="This email address has been verified">
                <BadgeCheck className="size-3.5" /> verified
              </span>
            )}
          </div>
        </div>
      </div>

      <div>
        <h4 className="mb-1 text-xs font-medium uppercase tracking-wide text-fg-4">Sign-in methods</h4>
        <div className="divide-y divide-line">
          <div className={row} data-method="password">
            <div className="flex min-w-0 items-center gap-2.5">
              <KeyRound className="size-4 shrink-0 text-fg-3" />
              <span className="text-sm text-fg">Password</span>
              {hasPassword ? <Badge tone="ok">Set</Badge> : <Badge>Not set</Badge>}
            </div>
            <Button variant="outline" size="sm" onClick={sendPasswordLink} loading={busy === "password"} disabled={busy !== null}>
              {hasPassword ? "Change" : "Set password"}
            </Button>
          </div>

          {providers.map((provider) => {
            const link = connected.find((c) => c.provider === provider);
            const isConnected = Boolean(link);
            const isAvailable = available.includes(provider);
            const lastMethod = isConnected && methodCount <= 1;
            return (
              <div key={provider} className={row} data-method={provider}>
                <div className="flex min-w-0 items-center gap-2.5">
                  <SocialIcon provider={provider} className="size-4 shrink-0" />
                  <span className="text-sm text-fg">{SOCIAL_LABEL[provider]}</span>
                  {isConnected ? <Badge tone="ok">Connected</Badge> : <Badge>Not connected</Badge>}
                </div>
                {link ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => disconnect(provider, link.accountId)}
                    loading={busy === provider}
                    disabled={busy !== null || lastMethod}
                    title={lastMethod ? "Set a password or connect another account first — this is your only way to sign in." : undefined}
                  >
                    Disconnect
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => connect(provider)} loading={busy === provider} disabled={busy !== null || !isAvailable}>
                    Connect
                  </Button>
                )}
              </div>
            );
          })}
        </div>
        {providers.length === 0 && (
          <p className="mt-2 text-xs leading-relaxed text-fg-3">
            Google and GitHub sign-in appear here once their keys are added to <code className="code-inline">.env</code> (see the README).
          </p>
        )}
      </div>
    </div>
  );
}
