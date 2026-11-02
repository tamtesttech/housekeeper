"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/ui";
import { createHousehold } from "./actions";

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const [state, action] = useActionState(createHousehold, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Your name" name="name" required maxLength={60} defaultValue={defaultName} autoComplete="given-name" hint="Shown to your housemates." />
      <Field label="Household name" name="household" required maxLength={60} placeholder="e.g. Kallio flat" />
      <FormMessage state={state} />
      <SubmitButton pendingText="Creating…" className="w-full">
        Create household
      </SubmitButton>
    </form>
  );
}
