"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/safe-redirect";

export type SignInState = { step: "email" | "code"; email?: string; next: string; error?: string; info?: string };

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export async function sendCode(prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const next = safeNextPath(formData.get("next"));
  if (!EMAIL_RE.test(email)) return { ...prev, step: "email", next, error: "Please enter a valid email address." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      // Used by the backup link in the email (see docs/supabase-setup.md).
      emailRedirectTo: `${publicEnv().NEXT_PUBLIC_APP_URL}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    console.error("[housekeeper] sign-in email failed", { status: error.status, code: error.code });
    const message =
      error.status === 429
        ? "Too many attempts. Please wait a minute and try again."
        : "We couldn't send the email. Please check the address and try again.";
    return { step: "email", email, next, error: message };
  }
  return { step: "code", email, next, info: `We sent a code to ${email}.` };
}

export async function verifyCode(prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("code") ?? "").replace(/\s/g, "");
  const next = safeNextPath(formData.get("next"));

  if (!/^\d{6,10}$/.test(token)) {
    return { step: "code", email, next, error: "Enter the code from the email (numbers only)." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    return { step: "code", email, next, error: "That code is wrong or has expired. Check it, or send a new one." };
  }
  redirect(next);
}
