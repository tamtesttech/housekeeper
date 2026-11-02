"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/data";
import { publicEnv } from "@/lib/env";
import { userMessage, type FormState } from "@/lib/errors";
import { generateInviteToken, hashInviteToken } from "@/lib/invite-token";
import { sendInviteEmail } from "@/lib/email";

// Every action re-checks the signed-in user and household on the server,
// and the database functions check permissions again.

export async function updateMyName(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireHousehold("/settings");
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 1 || name.length > 60) return { error: "Please enter a name (up to 60 characters)." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ display_name: name }).eq("id", user.id);
  if (error) return { error: userMessage(error) };
  refresh();
  return { ok: "Saved." };
}

export async function renameHousehold(_prev: FormState, formData: FormData): Promise<FormState> {
  const { household, role } = await requireHousehold("/settings");
  if (role !== "creator") return { error: "Only the person who created the household can rename it." };
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 1 || name.length > 60) return { error: "Please enter a name (up to 60 characters)." };
  const supabase = await createClient();
  const { error } = await supabase.from("households").update({ name }).eq("id", household.id);
  if (error) return { error: userMessage(error) };
  refresh();
  return { ok: "Saved." };
}

export type InviteState = { error?: string; link?: string; emailed?: boolean; email?: string } | undefined;

export async function createInvite(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const { household, role, displayName } = await requireHousehold("/settings");
  if (role !== "creator") return { error: "Only the person who created the household can invite people." };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = generateInviteToken();
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_invite", {
    p_household: household.id,
    p_email: email,
    p_token_hash: hashInviteToken(token),
  });
  if (error) return { error: userMessage(error) };

  const link = `${publicEnv().NEXT_PUBLIC_APP_URL}/invite/${token}`;
  const emailed = await sendInviteEmail({
    to: email,
    inviterName: displayName || "Your housemate",
    householdName: household.name,
    link,
  });
  refresh();
  return { link, emailed, email };
}

export async function revokeInvite(formData: FormData) {
  await requireHousehold("/settings");
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invite", { p_invite: String(formData.get("id") ?? "") });
  if (error) userMessage(error);
  refresh();
}

export async function removeMember(formData: FormData) {
  const { household } = await requireHousehold("/settings");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", {
    p_household: household.id,
    p_user: String(formData.get("userId") ?? ""),
  });
  if (error) userMessage(error);
  refresh();
}

export async function deleteHousehold(_prev: FormState, formData: FormData): Promise<FormState> {
  const { household, role } = await requireHousehold("/settings");
  if (role !== "creator") return { error: "Only the person who created the household can delete it." };
  if (String(formData.get("confirm") ?? "").trim() !== household.name) {
    return { error: `Type "${household.name}" exactly to confirm.` };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_household", { p_household: household.id });
  if (error) return { error: userMessage(error) };
  redirect("/onboarding");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
