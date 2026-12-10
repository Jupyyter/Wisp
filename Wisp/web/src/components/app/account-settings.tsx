"use client";

import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Camera, KeyRound, Loader2, MailCheck } from "lucide-react";
import { removeAvatar, uploadAvatar } from "@/lib/account-actions";
import { authClient } from "@/lib/auth-client";
import { Avatar } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/** Side of the square a profile picture is stored at. */
const AVATAR_SIZE = 256;

/** Crops the middle square of an image and scales it down in the browser, so only a small file is uploaded. */
async function squareAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  if (!blob) throw new Error("encode failed");
  return blob;
}

export function SectionTitle({ title, description }: { title: string; description?: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h3 className="text-base font-semibold tracking-[-0.01em] text-fg">{title}</h3>
      {description && <p className="mt-0.5 text-sm text-fg-3">{description}</p>}
    </div>
  );
}

/* ------------------------------ profile ------------------------------ */

/** Picture, name and (read-only) email. `onChanged` runs after anything was saved. */
export function ProfileSection({
  name,
  email,
  emailVerified,
  image,
  onChanged,
}: {
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  onChanged: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);

  // Free the local preview once it is replaced.
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("That isn't a picture", "Choose a PNG, JPEG, WebP or GIF image.");
    if (file.size > 15 * 1024 * 1024) return toast.error("That picture is too large", "Choose one under 15 MB.");
    setUploading(true);
    try {
      const blob = await squareAvatar(file);
      setPreview(URL.createObjectURL(blob));
      const fd = new FormData();
      fd.set("file", new File([blob], `avatar.${blob.type === "image/png" ? "png" : "webp"}`, { type: blob.type }));
      const res = await uploadAvatar(fd);
      if (!res.ok) {
        setPreview(null);
        toast.error("Could not update your picture", res.error);
      } else {
        toast.success("Picture updated");
        onChanged();
      }
    } catch {
      setPreview(null);
      toast.error("Could not read that picture", "Try a PNG or JPEG file.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function clear() {
    setRemoving(true);
    const res = await removeAvatar();
    setRemoving(false);
    if (!res.ok) return toast.error("Could not remove your picture", res.error);
    setPreview(null);
    toast.success("Picture removed");
    onChanged();
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const next = draft.trim();
    if (!next || next === name) return;
    setSaving(true);
    const res = await authClient.updateUser({ name: next });
    setSaving(false);
    if (res.error) return toast.error("Could not update your name", res.error.message);
    toast.success("Name updated");
    onChanged();
  }

  const shown = preview ?? image;

  return (
    <section>
      <SectionTitle title="Profile" description="How you appear to the people in your projects." />
      <div className="flex flex-wrap items-center gap-5">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group relative rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring"
          aria-label="Change profile picture"
          disabled={uploading}
        >
          <Avatar name={draft || name} image={shown} className="size-[4.5rem] border-2 border-brand-line text-2xl text-fg" />
          <span
            className={cn(
              "absolute inset-0 flex items-center justify-center rounded-full bg-overlay text-white transition-opacity",
              uploading ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
            )}
          >
            {uploading ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
          </span>
        </button>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>
              {image ? "Change picture" : "Upload picture"}
            </Button>
            {image && (
              <Button variant="ghost" size="sm" onClick={clear} loading={removing} disabled={uploading}>
                Remove
              </Button>
            )}
          </div>
          <p className="text-[13px] text-fg-3">PNG, JPEG or WebP. It is cropped to a square.</p>
        </div>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      </div>

      <form onSubmit={saveName} className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Field label="Name">
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60} required autoComplete="name" />
          </Field>
        </div>
        <Button type="submit" loading={saving} disabled={!draft.trim() || draft.trim() === name}>
          Save
        </Button>
      </form>

      <div className="mt-5">
        <Field label="Email">
          <div className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface-2/60 px-3.5 text-sm text-fg-2">
            <span className="min-w-0 truncate">{email}</span>
            {emailVerified && (
              <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-[550] text-ok-text" title="This email address has been confirmed">
                <BadgeCheck className="size-3.5" /> Confirmed
              </span>
            )}
          </div>
        </Field>
      </div>
    </section>
  );
}

/* ------------------------------ password ----------------------------- */

/** Changing (or setting) the password goes through a link sent by email. */
export function PasswordSection({ email, hasPassword }: { email: string; hasPassword: boolean }) {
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
        description={hasPassword ? "To change it we email you a link, so nobody who finds your session open can change it." : "You sign in with Google or GitHub. Add a password to sign in with your email too."}
      />
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-fg-3">
            {sent ? <MailCheck className="size-4 text-ok-text" /> : <KeyRound className="size-4" strokeWidth={1.75} />}
          </span>
          <div className="min-w-0 text-sm">
            {sent ? (
              <>
                <div className="font-[550] text-fg">Link sent to {email}</div>
                <div className="text-[13px] text-fg-3">It works for 60 minutes. Look in spam if it isn&apos;t there.</div>
              </>
            ) : (
              <>
                <div className="font-[550] text-fg">{hasPassword ? "Password is set" : "No password yet"}</div>
                <div className="truncate text-[13px] text-fg-3">The link goes to {email}.</div>
              </>
            )}
          </div>
        </div>
        <Button variant="outline" onClick={send} loading={sending}>
          {sent ? "Send again" : hasPassword ? "Email me a link" : "Set a password"}
        </Button>
      </div>
    </section>
  );
}
