"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, SubmitButton, buttonStyles } from "@/components/ui";
import { createInvite, deleteHousehold, renameHousehold, updateMyName, type InviteState } from "./actions";

export function NameForm({ defaultValue }: { defaultValue: string }) {
  const [state, action] = useActionState(updateMyName, undefined);
  return (
    <form action={action} className="space-y-3">
      <Field label="Your name" name="name" required maxLength={60} defaultValue={defaultValue} />
      <FormMessage state={state} />
      <SubmitButton variant="secondary" pendingText="Saving…">
        Save name
      </SubmitButton>
    </form>
  );
}

export function HouseholdNameForm({ defaultValue }: { defaultValue: string }) {
  const [state, action] = useActionState(renameHousehold, undefined);
  return (
    <form action={action} className="space-y-3">
      <Field label="Household name" name="name" required maxLength={60} defaultValue={defaultValue} />
      <FormMessage state={state} />
      <SubmitButton variant="secondary" pendingText="Saving…">
        Save household name
      </SubmitButton>
    </form>
  );
}

export function InviteForm() {
  const [state, action] = useActionState<InviteState, FormData>(createInvite, undefined);
  const [copied, setCopied] = useState(false);

  return (
    <div className="space-y-3">
      <form action={action} className="space-y-3">
        <Field label="Housemate's email" name="email" type="email" required autoComplete="off" placeholder="name@example.com" />
        <FormMessage state={state} />
        <SubmitButton pendingText="Creating invite…">Invite</SubmitButton>
      </form>

      {state?.link ? (
        <div className="space-y-2 rounded-xl bg-accent/10 p-3.5 text-sm">
          <p>
            {state.emailed
              ? `Invite emailed to ${state.email}. You can also send them this link:`
              : `Invite created for ${state.email}. Send them this link (by message or email):`}
          </p>
          <p className="break-all rounded-lg bg-surface px-3 py-2 font-mono text-xs">{state.link}</p>
          <button
            type="button"
            className={buttonStyles.secondary}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(state.link!);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                /* Clipboard blocked: the link is visible to copy by hand. */
              }
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
          <p className="text-xs text-muted">
            The link works once, only for {state.email}, and expires in 7 days. It won&apos;t be shown again.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function DeleteHouseholdForm({ householdName }: { householdName: string }) {
  const [state, action] = useActionState(deleteHousehold, undefined);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-muted">
        This permanently deletes the household, its chores and history for everyone. It can&apos;t be undone.
      </p>
      <Field label={`Type "${householdName}" to confirm`} name="confirm" required autoComplete="off" />
      <FormMessage state={state} />
      <SubmitButton variant="danger" pendingText="Deleting…">
        Delete household
      </SubmitButton>
    </form>
  );
}
