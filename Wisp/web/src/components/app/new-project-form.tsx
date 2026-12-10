"use client";

import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import type { ActionResult } from "@/lib/actions";
import { createProjectAction } from "@/lib/project-actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Notice } from "@/components/ui/input";

/** Names a new project and creates it (the action then opens it). */
export function NewProjectForm({ disabled, suggestion }: { disabled?: boolean; suggestion?: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(createProjectAction, null);
  return (
    <form action={action} className="space-y-5">
      <Field label="Project name" hint="Usually the product, website or client the assistant answers for. You can rename it later.">
        <Input name="name" required minLength={2} maxLength={60} autoFocus placeholder={suggestion ?? "Acme support"} disabled={disabled} className="h-11 text-[15px]" />
      </Field>
      {state && !state.ok && (
        <Notice tone="danger" role="alert">
          {state.error}
        </Notice>
      )}
      <Button type="submit" size="lg" loading={pending} disabled={disabled}>
        Create project <ArrowRight className="size-4" />
      </Button>
    </form>
  );
}
