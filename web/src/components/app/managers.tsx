"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Crown, Headset, Link2, LogOut, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { SettingsHeader } from "@/components/app/settings";
import { Avatar } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { fieldClass, Notice } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { LocalTime } from "@/components/ui/time";
import { toast } from "@/components/ui/toast";
import { changeManagerRole, createInviteLink, leaveChatbot, removeManager, revokeInviteLink, transferOwnership } from "@/lib/chatbot-actions";
import { ASSIGNABLE_ROLES, ROLE_INFO, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type ManagerView = { userId: string; name: string; email: string; image: string | null; role: Role; joinedAt: string };
type InviteView = { id: string; url: string; role: Role; creatorName: string | null; uses: number; maxUses: number | null; expiresAt: string };

type Props = {
  chatbot: { id: string; name: string };
  me: string;
  myRole: Role;
  canManage: boolean;
  managers: ManagerView[];
  invites: InviteView[];
  /** Why no one else can join right now (plan limit), if that's the case. */
  full: string | null;
};

const ROLE_ICON = { owner: Crown, admin: ShieldCheck, agent: Headset } satisfies Record<Role, unknown>;

/** The people who manage a chatbot, and the invite links that bring new ones in. */
export function Managers({ chatbot, me, myRole, canManage, managers, invites, full }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [inviting, setInviting] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: "remove" | "owner"; person: ManagerView } | null>(null);
  const [revoking, setRevoking] = useState<InviteView | null>(null);
  const [leaving, setLeaving] = useState(false);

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
    <>
      <SettingsHeader
        page="managers"
        action={
          canManage && (
            <Button onClick={() => setInviting(true)}>
              <UserPlus className="size-[18px]" strokeWidth={2} /> Invite people
            </Button>
          )
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
        <Card title="People">
          {/* In a narrow card (phones, small laptops), what can be done with somebody goes under their name. */}
          <ul className="@container space-y-2">
            {managers.map((m) => {
              const isMe = m.userId === me;
              const editable = canManage && !isMe && m.role !== "owner";
              return (
                <li key={m.userId} className="flex flex-wrap items-center gap-x-3.5 gap-y-3 rounded-2xl bg-surface-2 p-3 @[33rem]:flex-nowrap @[33rem]:pr-4">
                  <Avatar name={m.name} image={m.image} seed={m.email} className="size-12 text-lg" />
                  <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] @[33rem]:basis-0">
                    <div className="truncate text-base font-[620] text-fg">
                      {m.name}
                      {isMe && <span className="font-normal text-fg-3"> (you)</span>}
                    </div>
                    <div className="text-[15px] leading-snug text-fg-3 [overflow-wrap:anywhere]">
                      {m.email},{" "}
                      <span className="whitespace-nowrap">
                        joined <LocalTime value={m.joinedAt} mode="day" />
                      </span>
                    </div>
                  </div>
                  <div className="ml-[3.875rem] flex shrink-0 items-center gap-1 @[33rem]:ml-0">
                    {editable ? (
                      <select
                        aria-label={`Role of ${m.name}`}
                        value={m.role}
                        disabled={pending}
                        onChange={(e) => run(() => changeManagerRole(chatbot.id, m.userId, e.target.value), `${m.name} is now ${ROLE_INFO[e.target.value as Role].label.toLowerCase()}`)}
                        className={cn(fieldClass, "mr-1 h-10 w-auto cursor-pointer py-0 pl-3 pr-8 text-[15px]")}
                      >
                        {ASSIGNABLE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_INFO[r].label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge tone={m.role === "owner" ? "brand" : "neutral"} className="py-1.5">
                        {ROLE_INFO[m.role].label}
                      </Badge>
                    )}
                    {myRole === "owner" && !isMe && (
                      <Button size="icon" variant="ghost" title="Make owner" aria-label={`Make ${m.name} the owner`} disabled={pending} onClick={() => setConfirm({ kind: "owner", person: m })}>
                        <Crown className="size-[18px]" strokeWidth={2} />
                      </Button>
                    )}
                    {isMe && myRole !== "owner" && (
                      <Button size="sm" variant="danger-ghost" disabled={pending} onClick={() => setLeaving(true)}>
                        <LogOut className="size-4" strokeWidth={2} /> Leave
                      </Button>
                    )}
                    {editable && (
                      <Button size="icon" variant="danger-ghost" title="Remove" aria-label={`Remove ${m.name}`} disabled={pending} onClick={() => setConfirm({ kind: "remove", person: m })}>
                        <Trash2 className="size-[18px]" strokeWidth={2} />
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-5">
          {canManage && (
            <Card title="Invite links" description="Anyone with an active link can join. Turn a link off as soon as it has done its job.">
              {full && <Notice tone="warn">{full}</Notice>}
              {invites.length === 0 ? (
                !full && <p className="text-[15px] text-fg-3">No active links.</p>
              ) : (
                <ul className={cn("space-y-2", full && "mt-3")}>
                  {invites.map((inv) => (
                    <li key={inv.id} className="rounded-2xl bg-surface-2 p-4">
                      <div className="text-base font-[620] text-fg">
                        For {inv.maxUses === 1 ? `one ${ROLE_INFO[inv.role].label.toLowerCase()}` : `${ROLE_INFO[inv.role].label.toLowerCase()}s`}
                        <span className="font-normal text-fg-3">, {inv.maxUses === null ? `used ${inv.uses} times` : `${inv.uses} of ${inv.maxUses} joined`}</span>
                      </div>
                      <div className="mt-0.5 text-[15px] text-fg-3">
                        {inv.creatorName ? `${inv.creatorName} made it. ` : ""}Works until <LocalTime value={inv.expiresAt} mode="day" />
                      </div>
                      <div className="mt-3 flex items-center gap-1.5">
                        <CopyButton value={inv.url} label="Copy link" bordered className="h-9 px-3.5 text-sm" />
                        <Button size="sm" variant="danger-ghost" aria-label="Turn off this link" disabled={pending} onClick={() => setRevoking(inv)}>
                          Turn off
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Card title="What each role can do">
            <ul className="space-y-4">
              {(["owner", "admin", "agent"] as const).map((r) => {
                const Icon = ROLE_ICON[r];
                return (
                  <li key={r} className="flex gap-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                      <Icon className="size-5" strokeWidth={2} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-[620] leading-snug text-fg">{ROLE_INFO[r].label}</h3>
                      <p className="mt-0.5 text-[15px] leading-relaxed text-fg-3">{ROLE_INFO[r].description}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>

      <InviteDialog open={inviting} onClose={() => setInviting(false)} chatbot={chatbot} full={full} />

      <ConfirmDialog
        open={confirm?.kind === "remove"}
        onClose={() => !pending && setConfirm(null)}
        busy={pending}
        title={`Remove ${confirm?.person.name}?`}
        confirmLabel="Remove"
        description={<>They can no longer open {chatbot.name}. A new invite link can bring them back.</>}
        onConfirm={() => confirm && run(() => removeManager(chatbot.id, confirm.person.userId), `${confirm.person.name} removed`, () => setConfirm(null))}
      />
      <ConfirmDialog
        open={confirm?.kind === "owner"}
        onClose={() => !pending && setConfirm(null)}
        busy={pending}
        tone="primary"
        title={`Make ${confirm?.person.name} the owner?`}
        confirmLabel="Transfer ownership"
        description={
          <>
            {chatbot.name} moves onto {confirm?.person.name}&apos;s plan, and only they can delete it. You stay on as an admin, and only the new owner can give it back.
          </>
        }
        onConfirm={() => confirm && run(() => transferOwnership(chatbot.id, confirm.person.userId), `${confirm.person.name} now owns ${chatbot.name}`, () => setConfirm(null))}
      />
      <ConfirmDialog
        open={revoking !== null}
        onClose={() => !pending && setRevoking(null)}
        busy={pending}
        title="Turn this link off?"
        confirmLabel="Turn off"
        description="Nobody else can join with it. People who already joined stay."
        onConfirm={() => revoking && run(() => revokeInviteLink(chatbot.id, revoking.id), "Link turned off", () => setRevoking(null))}
      />
      <ConfirmDialog
        open={leaving}
        onClose={() => !pending && setLeaving(false)}
        busy={pending}
        title={`Leave ${chatbot.name}?`}
        confirmLabel="Leave"
        description="You can no longer open it. To come back you need a new invite link."
        onConfirm={() =>
          start(async () => {
            // On success the action leads to the other chatbots.
            const res = await leaveChatbot(chatbot.id);
            if (res && !res.ok) toast.error("That didn't work", res.error);
            setLeaving(false);
          })
        }
      />
    </>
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

function InviteDialog({ open, onClose, chatbot, full }: { open: boolean; onClose: () => void; chatbot: Props["chatbot"]; full: string | null }) {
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
    const res = await createInviteLink(chatbot.id, { role, days, maxUses });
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
      title={link ? "Your invite link" : `Invite people to manage ${chatbot.name}`}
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
            <code className="min-w-0 flex-1 truncate font-mono text-sm text-fg" data-testid="invite-link">
              {link}
            </code>
            <CopyButton value={link} />
          </div>
          <p className="text-[15px] leading-relaxed text-fg-3">
            Joins as <strong className="font-[600] text-fg">{ROLE_INFO[role].label.toLowerCase()}</strong>,{" "}
            {maxUses === null ? "for any number of people" : maxUses === 1 ? "for one person" : `for up to ${maxUses} people`}, for the next{" "}
            {EXPIRY.find((e) => e.days === days)?.label}. You can turn it off any time under Invite links.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <div className="mb-2 text-[15px] font-[600] text-fg">They join as</div>
            <div role="radiogroup" aria-label="Role" className="grid gap-2.5 sm:grid-cols-2">
              {(["agent", "admin"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={role === r}
                  onClick={() => setRole(r)}
                  className={cn(
                    "rounded-2xl border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                    role === r ? "border-brand bg-brand-soft" : "border-line hover:border-line-strong hover:bg-surface-2",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-base font-[620] text-fg">{ROLE_INFO[r].label}</span>
                    <span
                      className={cn("flex size-5 items-center justify-center rounded-full border-2", role === r ? "border-brand bg-brand text-brand-fg" : "border-field")}
                      aria-hidden
                    >
                      {role === r && <Check className="size-3" strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="mt-1.5 block text-[15px] leading-relaxed text-fg-2">{ROLE_INFO[r].description}</span>
                </button>
              ))}
            </div>
          </div>
          <Segmented label="Link works for" options={EXPIRY.map((e) => ({ value: e.days, label: e.label }))} value={days} onChange={setDays} />
          <Segmented label="Can be used by" options={USES} value={maxUses} onChange={setMaxUses} />
          {full && (
            <Notice tone="warn">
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
