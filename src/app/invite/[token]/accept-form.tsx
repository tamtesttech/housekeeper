"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/ui";
import { acceptInvite } from "./actions";

export function AcceptForm({ token, defaultName }: { token: string; defaultName: string }) {
  const [state, action] = useActionState(acceptInvite, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="Your name" name="name" required maxLength={60} defaultValue={defaultName} autoComplete="given-name" hint="Shown to your housemates." />
      <FormMessage state={state} />
      <SubmitButton pendingText="Joining…" className="w-full">
        Join household
      </SubmitButton>
    </form>
  );
}
