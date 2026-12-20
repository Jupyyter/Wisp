"use client";

import { useCallback, useId, useRef, useState } from "react";
import { ImageUp, Loader2, Pencil, Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/actions";
import { useDismiss } from "@/components/app/user-menu";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/** Side of the square a picture is stored at. */
const SIDE = 256;

/** Crops the middle square of an image and scales it down in the browser, so only a small file is uploaded. */
async function squarePicture(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIDE;
  canvas.height = SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  if (!blob) throw new Error("encode failed");
  return blob;
}

/**
 * A picture that is changed by clicking it, the way chat apps do it: a pencil
 * appears in its middle on hover, and a click offers "Change …" (pick a file)
 * and "Remove …". Used for the profile picture and for a chatbot's picture.
 * With `disabled` it is just the picture.
 */
export function EditablePicture({
  noun,
  hasImage,
  shape = "circle",
  upload,
  remove,
  onChanged,
  disabled = false,
  children,
}: {
  /** "profile picture", "picture" — for the menu and messages. */
  noun: string;
  hasImage: boolean;
  /** The picture's outline: people are round, chatbots rounded squares (see ChatbotPicture). */
  shape?: "circle" | "rounded";
  upload: (formData: FormData) => Promise<ActionResult<{ image: string }>>;
  remove: () => Promise<ActionResult>;
  /** The new picture after a change (null once removed). */
  onChanged: (image: string | null) => void;
  disabled?: boolean;
  /** The picture itself: an <Avatar> or a <ChatbotPicture>. */
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const menuId = useId();
  const radius = shape === "circle" ? "rounded-full" : "rounded-[28%]";
  const active = busy || open;
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);

  if (disabled) return <>{children}</>;

  async function pick(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("That isn't a picture", "Choose a PNG, JPEG, WebP or GIF image.");
    if (file.size > 15 * 1024 * 1024) return toast.error("That picture is too large", "Choose one under 15 MB.");
    setBusy(true);
    try {
      const blob = await squarePicture(file);
      const fd = new FormData();
      fd.set("file", new File([blob], "picture.webp", { type: blob.type }));
      const res = await upload(fd);
      if (!res.ok) return toast.error(`Could not change the ${noun}`, res.error);
      onChanged(res.data?.image ?? null);
      toast.success(`${Noun} changed`);
    } catch {
      toast.error("Could not read that picture", "Try a PNG or JPEG file.");
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    setOpen(false);
    setBusy(true);
    const res = await remove();
    setBusy(false);
    if (!res.ok) return toast.error(`Could not remove the ${noun}`, res.error);
    onChanged(null);
    toast.success(`${Noun} removed`);
  }

  const item =
    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-fg transition-colors hover:bg-brand-soft hover:text-brand-text disabled:pointer-events-none disabled:opacity-45";

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={busy}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Change or remove the ${noun}`}
        className={cn("group relative block cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring", radius)}
      >
        {/* The picture itself darkens. A dark layer on top would have edges of its own, and the picture would show around them.
            The grey behind it is for pictures with transparent parts, so the white pencil always has something dark under it. */}
        <span
          className={cn(
            "block transition-[filter]",
            radius,
            active ? "bg-[#999] brightness-[0.4]" : "group-hover:bg-[#999] group-hover:brightness-[0.4] group-focus-visible:bg-[#999] group-focus-visible:brightness-[0.4]",
          )}
        >
          {children}
        </span>
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center justify-center text-white transition-opacity",
            active ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
          )}
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Pencil className="size-5" strokeWidth={2.25} />}
        </span>
      </button>

      {open && (
        <div id={menuId} role="menu" className="popup on-stage absolute left-0 top-full z-30 mt-2 w-64 animate-fade-in rounded-3xl bg-bg p-2 text-fg shadow-pop">
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              fileRef.current?.click();
            }}
          >
            <ImageUp className="size-[18px]" strokeWidth={2} /> Change {noun}
          </button>
          <button type="button" role="menuitem" className={cn(item, "hover:bg-danger-soft hover:text-danger-text")} onClick={clear} disabled={!hasImage}>
            <Trash2 className="size-[18px]" strokeWidth={2} /> Remove {noun}
          </button>
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
