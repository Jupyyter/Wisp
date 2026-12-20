"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";
import { removeAvatar, uploadAvatar } from "@/lib/account-actions";
import { authClient } from "@/lib/auth-client";
import { EditablePicture } from "@/components/app/editable-picture";
import { Avatar } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

function SectionTitle({ title, description }: { title: string; description?: React.ReactNode }) {
  return (
    <div className="mb-3">
      <h4 className="text-[17px] font-[640] tracking-[-0.01em] text-fg">{title}</h4>
      {description && <p className="mt-1 text-[15px] leading-relaxed text-fg-3">{description}</p>}
    </div>
  );
}

/* ------------------------------ profile ------------------------------ */

/**
 * Account settings → Profile. At the top, the person exactly as the others in
 * their chatbots see them (the same row as under Managers: picture, username,
 * email — and nothing about their plan). The picture is changed by clicking
 * it; the username in its own section below, and the card follows at once.
 */
export function ProfileSettings({
  name,
  email,
  image,
  hasPassword,
  onChanged,
}: {
  name: string;
  email: string;
  image: string | null;
  hasPassword: boolean;
  /** Runs after something was saved (reloads the popup and the page). */
  onChanged: () => void;
}) {
  // What was just saved shows straight away, before the reload comes back.
  const [saved, setSaved] = useState<{ name?: string; image?: string | null }>({});
  const shownName = saved.name ?? name;
  const shownImage = "image" in saved ? (saved.image ?? null) : image;

  return (
    <div className="max-w-xl space-y-8">
      <section aria-label="How others see you">
        <div className="flex items-center gap-4 rounded-3xl bg-surface-2 p-4">
          <EditablePicture
            noun="profile picture"
            hasImage={Boolean(shownImage)}
            upload={uploadAvatar}
            remove={removeAvatar}
            onChanged={(next) => {
              setSaved((s) => ({ ...s, image: next }));
              onChanged();
            }}
          >
            <Avatar name={shownName} image={shownImage} seed={email} className="size-16 text-2xl" />
          </EditablePicture>
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg font-[640] text-fg">{shownName}</div>
            <div className="truncate text-[15px] text-fg-3">{email}</div>
          </div>
        </div>
        <p className="mt-2.5 text-sm text-fg-3">What other managers see. Click the picture to change or remove it.</p>
      </section>

      <UsernameSection
        name={shownName}
        onSaved={(next) => {
          setSaved((s) => ({ ...s, name: next }));
          onChanged();
        }}
      />

      <PasswordSection email={email} hasPassword={hasPassword} />
    </div>
  );
}

function UsernameSection({ name, onSaved }: { name: string; onSaved: (name: string) => void }) {
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);
  const next = draft.trim();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!next || next === name) return;
    setSaving(true);
    const res = await authClient.updateUser({ name: next });
    setSaving(false);
    if (res.error) return toast.error("Could not change your username", res.error.message);
    toast.success("Username changed");
    onSaved(next);
  }

  return (
    <section>
      <SectionTitle title="Username" />
      <form onSubmit={save} className="flex flex-col gap-3 sm:flex-row">
        <Input
          aria-label="Username"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={60}
          required
          autoComplete="username"
          className="min-w-0 sm:flex-1"
        />
        <Button type="submit" loading={saving} disabled={!next || next === name} className="h-12">
          Save
        </Button>
      </form>
    </section>
  );
}

/* ------------------------------ password ----------------------------- */

/** Changing (or setting) the password goes through a link sent by email. */
function PasswordSection({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function send() {
    setSending(true);
    const res = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setSending(false);
    if (res.error) return toast.error("Could not send the email", res.error.message);
    setSent(true);
    toast.success("Check your inbox", `We sent a link to ${email}.`);
  }

  return (
    <section>
      <SectionTitle
        title="Password"
        description={hasPassword ? `To change it, we email a link to ${email}, so nobody who finds your session open can.` : "You sign in with Google or GitHub. Add a password to sign in with your email too."}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="outline" onClick={send} loading={sending}>
          {sent ? "Send again" : hasPassword ? "Email me a link" : "Set a password"}
        </Button>
        {sent && (
          <p className="flex items-center gap-1.5 text-sm text-ok-text" role="status">
            <MailCheck className="size-4 shrink-0" strokeWidth={2} /> Sent to {email}. The link works for 60 minutes.
          </p>
        )}
      </div>
    </section>
  );
}
