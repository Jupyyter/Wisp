"use client";

import { useActionState, useEffect, useState } from "react";
import { updateBot, type ActionResult } from "@/lib/actions";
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
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Assistant name">
          <Input name="name" defaultValue={bot.name} required maxLength={60} />
        </Field>
        <Field label="Accent color" hint="Used by the widget.">
          <div className="flex h-10 items-center gap-3 rounded-xl border border-line bg-surface px-2">
            <input
              type="color"
              name="accentColor"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Accent color"
              className="size-7 cursor-pointer rounded-md border-0 bg-transparent p-0"
            />
            <span className="font-mono text-[13px] text-fg-2">{color}</span>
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
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 transition-colors hover:border-line-strong">
        <input type="checkbox" name="handoffEnabled" defaultChecked={bot.handoffEnabled} className="mt-0.5 size-4 accent-brand" />
        <span className="text-sm">
          <span className="font-medium text-fg">Enable human handoff</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-fg-3">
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
