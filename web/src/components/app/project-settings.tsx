"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LogOut, Trash2 } from "lucide-react";
import { deleteProjectAction, leaveProject, removeProjectPicture, renameProject, uploadProjectPicture } from "@/lib/project-actions";
import { EditablePicture } from "@/components/app/editable-picture";
import { ProjectTile } from "@/components/app/project-tile";
import { Button } from "@/components/ui/button";
import { Field, Input, Notice } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

/**
 * Settings → General → Project profile: the project as it appears at the top
 * of the menu — its picture and name — with the date it was created. The
 * picture changes by clicking it, the name in the field below, and the card
 * (and the menu) follow straight away.
 */
export function ProjectProfile({
  projectId,
  name,
  image,
  color,
  created,
  canEdit,
}: {
  projectId: string;
  name: string;
  image: string | null;
  color: string;
  /** "December 10, 2026" */
  created: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState<{ name?: string; image?: string | null }>({});
  const shownName = saved.name ?? name;
  const shownImage = "image" in saved ? (saved.image ?? null) : image;

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface px-5 py-3.5">
          <EditablePicture
            noun="project picture"
            shape="rounded"
            hasImage={Boolean(shownImage)}
            upload={(fd) => uploadProjectPicture(projectId, fd)}
            remove={() => removeProjectPicture(projectId)}
            onChanged={(next) => {
              setSaved((s) => ({ ...s, image: next }));
              router.refresh();
            }}
            disabled={!canEdit}
          >
            <ProjectTile name={shownName} image={shownImage} color={color} />
          </EditablePicture>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-[550] text-fg">{shownName}</div>
            <div className="truncate text-[13px] text-fg-3">Created on {created}</div>
          </div>
        </div>
        {canEdit && <p className="mt-2 text-[13px] text-fg-4">Click the picture to change or remove it. Without one, the project shows its initial on the widget&apos;s colour.</p>}
      </div>

      <ProjectNameForm
        projectId={projectId}
        name={shownName}
        canRename={canEdit}
        onSaved={(next) => {
          setSaved((s) => ({ ...s, name: next }));
          router.refresh();
        }}
      />
    </div>
  );
}

function ProjectNameForm({ projectId, name, canRename, onSaved }: { projectId: string; name: string; canRename: boolean; onSaved: (name: string) => void }) {
  const [draft, setDraft] = useState(name);
  const [pending, start] = useTransition();
  const next = draft.trim();

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 2 || next === name) return;
    const fd = new FormData();
    fd.set("projectId", projectId);
    fd.set("name", next);
    start(async () => {
      const res = await renameProject(null, fd);
      if (!res.ok) return void toast.error("Could not rename the project", res.error);
      toast.success("Project renamed");
      onSaved(next);
    });
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="min-w-0 flex-1">
        <Field label="Project name" hint={canRename ? undefined : "Only owners and admins can rename the project."}>
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} required minLength={2} maxLength={60} disabled={!canRename} />
        </Field>
      </div>
      {canRename && (
        <Button type="submit" loading={pending} disabled={next === name.trim() || next.length < 2}>
          Save
        </Button>
      )}
    </form>
  );
}

/**
 * The end of a project. The owner can delete it (typing its name to confirm);
 * everyone else can leave it.
 */
export function DangerZone({ projectId, name, isOwner }: { projectId: string; name: string; isOwner: boolean }) {
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);

  function remove() {
    setError(null);
    start(async () => {
      // On success the action redirects away from this page.
      const res = await deleteProjectAction(projectId, typed);
      if (res && !res.ok) setError(res.error);
    });
  }

  function leave() {
    start(async () => {
      const res = await leaveProject(projectId);
      if (res && !res.ok) {
        toast.error("Could not leave the project", res.error);
        setLeaving(false);
      }
    });
  }

  return (
    <div className="rounded-2xl border border-danger-line/70">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div className="min-w-0 max-w-lg">
          <p className="text-sm leading-relaxed text-fg-2">
            {isOwner
              ? "Removes the assistant, every source, conversation, API key and invite link, for everyone in the project. This can't be undone."
              : "You lose access to its inbox and knowledge base. Someone with an invite link can bring you back."}
          </p>
        </div>
        {isOwner ? (
          <Button variant="danger" onClick={() => setDeleting(true)}>
            <Trash2 className="size-4" /> Delete project
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setLeaving(true)}>
            <LogOut className="size-4" /> Leave project
          </Button>
        )}
      </div>

      <Modal
        open={deleting}
        onClose={() => !pending && (setDeleting(false), setTyped(""), setError(null))}
        dismissable={!pending}
        size="sm"
        title="Delete project?"
        description={<>Everything in {name} is removed for everyone. This can&apos;t be undone.</>}
        footer={
          <>
            <Button variant="ghost" onClick={() => (setDeleting(false), setTyped(""), setError(null))} disabled={pending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove} loading={pending} disabled={typed.trim() !== name.trim()}>
              Delete forever
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={`Type “${name}” to confirm`}>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} placeholder={name} data-autofocus />
          </Field>
          {error && (
            <Notice tone="danger" role="alert">
              {error}
            </Notice>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={leaving}
        onClose={() => !pending && setLeaving(false)}
        onConfirm={leave}
        busy={pending}
        title="Leave project?"
        confirmLabel="Leave"
        description={<>You&apos;ll no longer see {name}. To come back you need a new invite link.</>}
      />
    </div>
  );
}
