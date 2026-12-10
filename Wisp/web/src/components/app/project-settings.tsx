"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { LogOut, Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/actions";
import { deleteProjectAction, leaveProject, renameProject } from "@/lib/project-actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Notice } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

/** Settings → General: the project's name. */
export function ProjectNameForm({ projectId, name, canRename }: { projectId: string; name: string; canRename: boolean }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(renameProject, null);
  const [draft, setDraft] = useState(name);

  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success("Project renamed");
    else toast.error("Could not rename the project", state.error);
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="min-w-0 flex-1">
        <Field label="Project name" hint={canRename ? "Shown in the project switcher and in emails to the team." : "Only owners and admins can rename the project."}>
          <Input name="name" value={draft} onChange={(e) => setDraft(e.target.value)} required minLength={2} maxLength={60} disabled={!canRename} />
        </Field>
      </div>
      {canRename && (
        <Button type="submit" loading={pending} disabled={draft.trim() === name.trim() || draft.trim().length < 2} className="sm:mb-[1.625rem]">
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
          <h3 className="text-[15px] font-[600] text-fg">{isOwner ? "Delete this project" : "Leave this project"}</h3>
          <p className="mt-0.5 text-sm leading-relaxed text-fg-3">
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
