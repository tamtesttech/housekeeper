"use client";

import { useActionState } from "react";
import { Field, SubmitButton, buttonStyles } from "@/components/ui";
import { sendCode, verifyCode, type SignInState } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [emailState, emailAction] = useActionState(sendCode, { step: "email", next } as SignInState);
  const [codeState, codeAction] = useActionState(verifyCode, { step: "code", next } as SignInState);
  const [, resendAction] = useActionState(sendCode, { step: "email", next } as SignInState);

  if (emailState.step === "code" && emailState.email) {
    const email = emailState.email;
    return (
      <div className="space-y-5">
        <p className="text-sm text-muted">
          We sent a sign-in code to <span className="font-medium text-foreground">{email}</span>. It can take a
          minute to arrive; check your spam folder too.
        </p>
        <form action={codeAction} className="space-y-4">
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <Field
            label="Code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={12}
            required
            autoFocus
            placeholder="123456"
          />
          {codeState.error ? (
            <p role="alert" className="text-sm text-overdue">
              {codeState.error}
            </p>
          ) : null}
          <SubmitButton pendingText="Checking…" className="w-full">
            Sign in
          </SubmitButton>
        </form>
        <div className="flex items-center justify-between text-sm">
          <form action={resendAction}>
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="next" value={next} />
            <SubmitButton variant="quiet" pendingText="Sending…">
              Send a new code
            </SubmitButton>
          </form>
          <a href={`/sign-in${next !== "/today" ? `?next=${encodeURIComponent(next)}` : ""}`} className={buttonStyles.quiet}>
            Use a different email
          </a>
        </div>
      </div>
    );
  }

  return (
    <form action={emailAction} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        autoFocus
        defaultValue={emailState.email}
        placeholder="you@example.com"
      />
      {emailState.error ? (
        <p role="alert" className="text-sm text-overdue">
          {emailState.error}
        </p>
      ) : null}
      <SubmitButton pendingText="Sending…" className="w-full">
        Email me a code
      </SubmitButton>
      <p className="text-xs text-muted">No password needed. New here? This creates your account.</p>
    </form>
  );
}
