"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/data";
import { userMessage, type FormState } from "@/lib/errors";
import { hashInviteToken, isWellFormedInviteToken } from "@/lib/invite-token";

export async function acceptInvite(_prev: FormState, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  if (!isWellFormedInviteToken(token)) return { error: "This invite link is not valid." };
  await requireUser(`/invite/${token}`);

  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invite", {
    p_token_hash: hashInviteToken(token),
    p_display_name: String(formData.get("name") ?? ""),
  });
  if (error) return { error: userMessage(error) };
  redirect("/today");
}

export async function signOutAndRetry(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/sign-in?next=${encodeURIComponent(`/invite/${isWellFormedInviteToken(token) ? token : ""}`)}`);
}
