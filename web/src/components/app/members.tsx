"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Crown, Link2, Trash2, UserPlus, X } from "lucide-react";
import { Avatar } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { fieldClass, Notice } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { LocalTime } from "@/components/ui/time";
import { toast } from "@/components/ui/toast";
import { changeMemberRole, createInviteLink, removeMember, revokeInviteLink, transferOwnership } from "@/lib/project-actions";
import { ASSIGNABLE_ROLES, ROLE_INFO, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export type MemberView = { userId: string; name: string; email: string; image: string | null; role: Role; joinedAt: string };
export type InviteView = { id: string; url: string; role: Role; creatorName: string | null; uses: number; maxUses: number | null; expiresAt: string };

type Props = {
  projectId: string;
  projectName: string;
  me: string;
  myRole: Role;
  canManage: boolean;
  members: MemberView[];
  invites: InviteView[];
  /** Why no one else can join right now (plan limit), if that's the case. */
  full: string | null;
};

const roleTone = { owner: "brand", admin: "info", agent: "neutral" } as const;

/** Settings → Members: the people in the project and the invite links that bring new ones in. */
export function Members({ projectId, projectName, me, myRole, canManage, members, invites, full }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [inviting, setInviting] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: "remove" | "owner"; member: MemberView } | null>(null);
  const [revoking, setRevoking] = useState<InviteView | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, success: string, after?: () => void) {
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(success);
      else toast.error("That didn't work", res.error);
      after?.();
      router.refresh();
    });
  }

  return (
    <div className="space-y-12">
      <section aria-labelledby="people-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="people-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
              People
            </h2>
            <p className="mt-0.5 text-sm text-fg-3">{members.length === 1 ? "Just you so far." : `${members.length} people work on ${projectName}.`}</p>
          </div>
          {canManage && (
            <Button onClick={() => setInviting(true)}>
              <UserPlus className="size-4" /> Invite people
            </Button>
          )}
        </div>

        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {members.map((m) => {
            const isMe = m.userId === me;
            const editable = canManage && !isMe && m.role !== "owner";
            return (
              <li key={m.userId} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3.5 sm:flex-nowrap">
                <Avatar name={m.name} image={m.image} className="border-brand-line text-fg" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-[550] text-fg">
                    {m.name}
                    {isMe && <span className="font-normal text-fg-3"> (you)</span>}
                  </div>
                  <div className="truncate text-[13px] text-fg-3">
                    {m.email} · joined <LocalTime value={m.joinedAt} mode="day" />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {editable ? (
                    <select
                      aria-label={`Role of ${m.name}`}
                      value={m.role}
                      disabled={pending}
                      onChange={(e) => run(() => changeMemberRole(projectId, m.userId, e.target.value), `${m.name} is now ${ROLE_INFO[e.target.value as Role].label.toLowerCase()}`)}
                      className={cn(fieldClass, "h-8 w-auto cursor-pointer rounded-full py-0 pl-3 pr-8 text-[13px]")}
                    >
                      {ASSIGNABLE_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_INFO[r].label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Badge tone={roleTone[m.role]}>{ROLE_INFO[m.role].label}</Badge>
                  )}
                  {myRole === "owner" && !isMe && (
                    <Button size="icon" variant="ghost" title="Make owner" aria-label={`Make ${m.name} the owner`} disabled={pending} onClick={() => setConfirm({ kind: "owner", member: m })}>
                      <Crown className="size-4" strokeWidth={1.75} />
                    </Button>
                  )}
                  {editable && (
                    <Button size="icon" variant="danger-ghost" title="Remove" aria-label={`Remove ${m.name}`} disabled={pending} onClick={() => setConfirm({ kind: "remove", member: m })}>
                      <Trash2 className="size-4" strokeWidth={1.75} />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <dl className="mt-5 grid gap-3 text-[13px] sm:grid-cols-3">
          {(["owner", "admin", "agent"] as const).map((r) => (
            <div key={r} className="rounded-xl bg-surface-2/70 px-3.5 py-3">
              <dt className="font-[600] text-fg">{ROLE_INFO[r].label}</dt>
              <dd className="mt-0.5 leading-relaxed text-fg-3">{ROLE_INFO[r].description}</dd>
            </div>
          ))}
        </dl>
      </section>

      {canManage && (
        <section aria-labelledby="links-heading">
          <h2 id="links-heading" className="text-base font-semibold tracking-[-0.01em] text-fg">
            Invite links
          </h2>
          <p className="mt-0.5 text-sm text-fg-3">Anyone with an active link can join. Turn a link off as soon as it has done its job.</p>
          {full && (
            <Notice tone="warn" className="mt-4 text-[13px]">
              {full}
            </Notice>
          )}
          {invites.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<Link2 className="size-5" strokeWidth={1.75} />}
                title="No active links"
                description="Create one with Invite people and send it to whoever should join."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {invites.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 sm:flex-nowrap">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-fg-3">
                    <Link2 className="size-4" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono text-[13px] text-fg" title={inv.url}>
                        {inv.url.replace(/^https?:\/\//, "")}
                      </span>
                    </div>
                    <div className="truncate text-[13px] text-fg-3">
                      Joins as {ROLE_INFO[inv.role].label.toLowerCase()} · {inv.maxUses === null ? `used ${inv.uses} times` : `${inv.uses} of ${inv.maxUses} used`} · expires{" "}
                      <LocalTime value={inv.expiresAt} mode="day" />
                      {inv.creatorName ? ` · by ${inv.creatorName}` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <CopyButton value={inv.url} label="Copy link" bordered />
                    <Button size="icon" variant="danger-ghost" title="Turn off" aria-label="Turn this link off" disabled={pending} onClick={() => setRevoking(inv)}>
                      <X className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <InviteDialog open={inviting} onClose={() => setInviting(false)} projectId={projectId} projectName={projectName} full={full} />

      <ConfirmDialog
        open={confirm?.kind === "remove"}
        onClose={() => !pending && setConfirm(null)}
        busy={pending}
        title={`Remove ${confirm?.member.name}?`}
        confirmLabel="Remove"
        description={<>They lose access to {projectName} right away. A new invite link can bring them back.</>}
        onConfirm={() => confirm && run(() => removeMember(projectId, confirm.member.userId), `${confirm.member.name} removed`, () => setConfirm(null))}
      />
      <ConfirmDialog
        open={confirm?.kind === "owner"}
        onClose={() => !pending && setConfirm(null)}
        busy={pending}
        tone="primary"
        title={`Make ${confirm?.member.name} the owner?`}
        confirmLabel="Transfer ownership"
        description={
          <>
            {projectName} moves onto {confirm?.member.name}&apos;s plan, and only they can delete it. You stay in the project as an admin, and only the new owner can give ownership back.
          </>
        }
        onConfirm={() => confirm && run(() => transferOwnership(projectId, confirm.member.userId), `${confirm.member.name} now owns the project`, () => setConfirm(null))}
      />
      <ConfirmDialog
        open={revoking !== null}
        onClose={() => !pending && setRevoking(null)}
        busy={pending}
        title="Turn this link off?"
        confirmLabel="Turn off"
        description="Nobody else can join with it. People who already joined stay in the project."
        onConfirm={() => revoking && run(() => revokeInviteLink(projectId, revoking.id), "Link turned off", () => setRevoking(null))}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Creating a link                                                     */
/* ------------------------------------------------------------------ */

const EXPIRY = [
  { days: 1, label: "1 day" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
];
const USES: { value: number | null; label: string }[] = [
  { value: 1, label: "1 person" },
  { value: 5, label: "5 people" },
  { value: 25, label: "25 people" },
  { value: null, label: "No limit" },
];

function Segmented<T>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <div className="mb-1.5 text-[13px] font-[550] text-fg">{label}</div>
      <div role="radiogroup" aria-label={label} className="flex w-fit max-w-full flex-wrap gap-1 rounded-full bg-surface-2 p-1">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-8 rounded-full px-3.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
              o.value === value ? "bg-surface font-[550] text-fg shadow-soft" : "text-fg-3 hover:text-fg",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function InviteDialog({ open, onClose, projectId, projectName, full }: { open: boolean; onClose: () => void; projectId: string; projectName: string; full: string | null }) {
  const router = useRouter();
  const [role, setRole] = useState<"agent" | "admin">("agent");
  const [days, setDays] = useState(7);
  const [maxUses, setMaxUses] = useState<number | null>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  function reset() {
    setLink(null);
    setError(null);
  }

  function close() {
    if (busy) return;
    onClose();
    // Keep the choices for next time, but not the link.
    setTimeout(reset, 200);
  }

  async function create() {
    setBusy(true);
    setError(null);
    const res = await createInviteLink(projectId, { role, days, maxUses });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setLink(res.data?.url ?? null);
    router.refresh();
  }

  return (
    <Modal
      open={open}
      onClose={close}
      dismissable={!busy}
      title={link ? "Your invite link" : `Invite people to ${projectName}`}
      description={link ? "Send it to the people who should join, in a message or an email." : "Create a link and share it. Whoever opens it signs in (or creates an account) and joins."}
      footer={
        link ? (
          <>
            <Button variant="ghost" onClick={reset}>
              Create another
            </Button>
            <Button onClick={close}>Done</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={create} loading={busy} disabled={Boolean(full)}>
              <Link2 className="size-4" /> Create link
            </Button>
          </>
        )
      }
    >
      {link ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl bg-surface-2 py-1.5 pl-3.5 pr-1.5">
            <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-fg" data-testid="invite-link">
              {link}
            </code>
            <CopyButton value={link} />
          </div>
          <p className="text-sm leading-relaxed text-fg-3">
            Joins as <strong className="font-[600] text-fg">{ROLE_INFO[role].label.toLowerCase()}</strong>,{" "}
            {maxUses === null ? "for any number of people" : maxUses === 1 ? "for one person" : `for up to ${maxUses} people`}, for the next{" "}
            {EXPIRY.find((e) => e.days === days)?.label}. You can turn it off any time under Invite links.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <div className="mb-1.5 text-[13px] font-[550] text-fg">They join as</div>
            <div role="radiogroup" aria-label="Role" className="grid gap-2.5 sm:grid-cols-2">
              {(["agent", "admin"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={role === r}
                  onClick={() => setRole(r)}
                  className={cn(
                    "rounded-2xl border-[1.5px] p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                    role === r ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-[600] text-fg">{ROLE_INFO[r].label}</span>
                    <span
                      className={cn("flex size-5 items-center justify-center rounded-full border-[1.5px]", role === r ? "border-brand bg-brand text-brand-fg" : "border-line-strong")}
                      aria-hidden
                    >
                      {role === r && <Check className="size-3" strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="mt-1.5 block text-[13px] leading-relaxed text-fg-3">{ROLE_INFO[r].description}</span>
                </button>
              ))}
            </div>
          </div>
          <Segmented label="Link works for" options={EXPIRY.map((e) => ({ value: e.days, label: e.label }))} value={days} onChange={setDays} />
          <Segmented label="Can be used by" options={USES} value={maxUses} onChange={setMaxUses} />
          {full && (
            <Notice tone="warn" className="text-[13px]">
              {full}
            </Notice>
          )}
          {error && (
            <Notice tone="danger" role="alert">
              {error}
            </Notice>
          )}
        </div>
      )}
    </Modal>
  );
}
