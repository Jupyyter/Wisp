"use client";

import { useActionState, useEffect, useState } from "react";
import { ArrowUp, X } from "lucide-react";
import { updateAssistant, updateWidget, type ActionResult } from "@/lib/actions";
import { Mark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Code, Field, Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

function useSavedToast(state: ActionResult | null, what: string) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(`${what} saved`);
    else toast.error("Could not save", state.error);
  }, [state, what]);
}

/* ------------------------------------------------------------------ */
/* Settings → Assistant                                                */
/* ------------------------------------------------------------------ */

type AssistantFields = { name: string; greeting: string; systemPrompt: string; handoffEnabled: boolean; accentColor: string };

export function AssistantForm({ projectId, bot }: { projectId: string; bot: AssistantFields }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(updateAssistant, null);
  const [name, setName] = useState(bot.name);
  const [greeting, setGreeting] = useState(bot.greeting);
  useSavedToast(state, "Assistant");

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-12">
      <form action={action} className="min-w-0 space-y-5 lg:col-span-7">
        <input type="hidden" name="projectId" value={projectId} />
        <Field label="Assistant name" hint="Shown at the top of the chat window.">
          <Input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
        </Field>
        <Field label="Greeting" hint="The first message visitors see, before they ask anything.">
          <Input name="greeting" value={greeting} onChange={(e) => setGreeting(e.target.value)} required maxLength={300} />
        </Field>
        <Field label="Instructions" hint="Tone and rules for the model. The retrieved passages and the citation rules are added automatically.">
          <Textarea name="systemPrompt" defaultValue={bot.systemPrompt} rows={7} required minLength={10} maxLength={4000} />
        </Field>
        <label className="flex cursor-pointer items-start gap-3.5 rounded-2xl bg-human-soft px-4 py-3.5 transition-colors">
          <input type="checkbox" name="handoffEnabled" defaultChecked={bot.handoffEnabled} className="mt-0.5 size-4 accent-human" />
          <span className="text-sm">
            <span className="font-[550] text-fg">Hand over to a person when needed</span>
            <span className="mt-0.5 block text-[13px] leading-relaxed text-fg-2">
              Gives the model a <Code>request_human</Code> tool. Those conversations go to the inbox, the team gets an email, and the assistant stays quiet until
              someone hands the conversation back.
            </span>
          </span>
        </label>
        <div className="pt-1">
          <Button type="submit" loading={pending}>
            Save changes
          </Button>
        </div>
      </form>

      <div className="min-w-0 lg:col-span-5">
        <p className="mb-3 text-sm font-[550] text-fg">What visitors see first</p>
        <ChatPreview accent={bot.accentColor} name={name || "Assistant"} greeting={greeting || "…"} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Settings → Widget                                                   */
/* ------------------------------------------------------------------ */

type WidgetFields = { accentColor: string; allowedOrigins: string; name: string; greeting: string };

const SWATCHES = ["#6d5dfc", "#2563eb", "#0f766e", "#15803d", "#c2410c", "#be123c", "#7c3aed", "#1d1547"];

export function WidgetForm({ projectId, bot }: { projectId: string; bot: WidgetFields }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(updateWidget, null);
  const [color, setColor] = useState(bot.accentColor);
  useSavedToast(state, "Widget");

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-12">
      <form action={action} className="min-w-0 space-y-6 lg:col-span-7">
        <input type="hidden" name="projectId" value={projectId} />
        <Field label="Accent colour" hint="Paints the chat button, the header and the visitor's messages. It is also the colour of the project's tile in Wisp.">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-10 items-center gap-3 rounded-xl border border-line-strong bg-surface pl-2 pr-3 transition-colors hover:border-fg-4">
              <input
                type="color"
                name="accentColor"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Accent colour"
                className="size-7 cursor-pointer rounded-md border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[13px] text-fg-2">{color}</span>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Suggested colours">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Use ${c}`}
                  aria-pressed={color.toLowerCase() === c}
                  className={cn(
                    "size-7 rounded-full ring-offset-2 ring-offset-bg transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-ring",
                    color.toLowerCase() === c && "ring-2 ring-fg",
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        </Field>
        <Field label="Allowed websites" hint="The widget only works on these sites. Separate them with commas; leave empty to allow any site.">
          <Input name="allowedOrigins" defaultValue={bot.allowedOrigins} placeholder="https://example.com, https://help.example.com" />
        </Field>
        <div className="pt-1">
          <Button type="submit" loading={pending}>
            Save changes
          </Button>
        </div>
      </form>

      <div className="min-w-0 lg:col-span-5">
        <p className="mb-3 text-sm font-[550] text-fg">Preview</p>
        <ChatPreview accent={color} name={bot.name} greeting={bot.greeting} visitor="Do you ship to Romania?" launcher />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Preview                                                             */
/* ------------------------------------------------------------------ */

/**
 * A still of the widget as visitors see it, in the chosen colour: header,
 * greeting, optionally a visitor's message, the input and the launcher.
 * It mirrors src/widget/styles.ts.
 */
function ChatPreview({ accent, name, greeting, visitor, launcher }: { accent: string; name: string; greeting: string; visitor?: string; launcher?: boolean }) {
  return (
    <div className="rounded-3xl bg-surface-2 p-5 sm:p-6" aria-hidden>
      <div className="mx-auto max-w-[22rem] overflow-hidden rounded-[22px] bg-surface shadow-pop">
        <div className="flex items-center gap-3 px-4 py-3.5 text-white" style={{ background: accent }}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/20">
            <Mark className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-[600] leading-tight">{name}</span>
            <span className="block text-xs leading-tight opacity-85">Online</span>
          </span>
          <X className="size-4 opacity-80" />
        </div>
        <div className="space-y-3 px-3.5 py-4 text-[14px] leading-normal">
          <div className="max-w-[88%] rounded-[20px] rounded-bl-[7px] bg-surface-2 px-3.5 py-2.5 text-fg">{greeting}</div>
          {visitor && (
            <div className="ml-auto w-fit max-w-[88%] rounded-[20px] rounded-br-[7px] px-3.5 py-2.5 text-white" style={{ background: accent }}>
              {visitor}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 border-t border-line p-3">
          <span className="flex h-10 flex-1 items-center rounded-full border border-line px-4 text-[13px] text-fg-4">Write a message…</span>
          <span className="flex size-10 items-center justify-center rounded-full text-white" style={{ background: accent }}>
            <ArrowUp className="size-4" />
          </span>
        </div>
      </div>
      {launcher && (
        <div className="mx-auto mt-4 flex max-w-[22rem] justify-end">
          <span className="flex size-12 items-center justify-center rounded-full text-white shadow-[0_14px_34px_-12px_rgba(21,15,61,.6)]" style={{ background: accent }}>
            <Mark className="size-6" />
          </span>
        </div>
      )}
    </div>
  );
}
