"use client";

import { useActionState, useEffect, useState } from "react";
import { updateBot, type ActionResult } from "@/lib/actions";
import { Mark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Code, Field, Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

type BotFields = {
  name: string;
  greeting: string;
  systemPrompt: string;
  accentColor: string;
  allowedOrigins: string;
  handoffEnabled: boolean;
};

export function BotSettingsForm({ bot }: { bot: BotFields }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(updateBot, null);
  const [color, setColor] = useState(bot.accentColor);

  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success("Assistant saved");
    else toast.error("Could not save", state.error);
  }, [state]);

  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Assistant name">
          <Input name="name" defaultValue={bot.name} required maxLength={60} />
        </Field>
        <Field label="Accent color" hint="Used by the widget. The preview shows the chat button and a customer message.">
          <div className="flex h-10 items-center gap-3 rounded-xl border border-line-strong bg-surface pl-2 pr-2.5 transition-colors hover:border-fg-4">
            <input
              type="color"
              name="accentColor"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Accent color"
              className="size-7 cursor-pointer rounded-md border-0 bg-transparent p-0"
            />
            <span className="font-mono text-[13px] text-fg-2">{color}</span>
            {/* Live preview in the chosen colour: the widget's launcher and a visitor's bubble. */}
            <span className="ml-auto flex items-center gap-1.5" aria-hidden>
              <span className="rounded-full rounded-br-sm px-2.5 py-1 text-[11px] font-[550] leading-none text-white" style={{ background: color }}>
                Hello
              </span>
              <span className="flex size-6 items-center justify-center rounded-full text-white" style={{ background: color }}>
                <Mark className="size-3.5" />
              </span>
            </span>
          </div>
        </Field>
      </div>
      <Field label="Greeting" hint="First message visitors see.">
        <Input name="greeting" defaultValue={bot.greeting} required maxLength={300} />
      </Field>
      <Field label="System prompt" hint="Tone and rules. Retrieved context and citation rules are appended automatically.">
        <Textarea name="systemPrompt" defaultValue={bot.systemPrompt} rows={6} required minLength={10} />
      </Field>
      <Field label="Allowed origins" hint="Comma-separated list of sites allowed to embed the widget. Leave empty to allow any.">
        <Input name="allowedOrigins" defaultValue={bot.allowedOrigins} placeholder="https://example.com, https://app.example.com" />
      </Field>
      <label className="flex cursor-pointer items-start gap-3.5 rounded-2xl bg-human-soft px-4 py-3.5 transition-colors">
        <input type="checkbox" name="handoffEnabled" defaultChecked={bot.handoffEnabled} className="mt-0.5 size-4 accent-human" />
        <span className="text-sm">
          <span className="font-[550] text-fg">Enable human handoff</span>
          <span className="mt-0.5 block text-[13px] leading-relaxed text-fg-2">
            Gives the model a <Code>request_human</Code> tool, routes those conversations to the inbox and emails the team.
          </span>
        </span>
      </label>

      <div className="pt-1">
        <Button type="submit" loading={pending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
