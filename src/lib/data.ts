import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Data access layer: the only place pages read the current user and their
 * household. Every read uses the signed-in user's Supabase client, so
 * row-level security in the database applies on top of these checks.
 */

export type CurrentUser = { id: string; email: string };

export type Member = {
  userId: string;
  displayName: string;
  role: "creator" | "member";
  joinedAt: string;
  isMe: boolean;
};

export type HouseholdContext = {
  user: CurrentUser;
  household: { id: string; name: string; timezone: string };
  role: "creator" | "member";
  displayName: string;
  members: Member[];
};

/** The verified signed-in user (checked with the Supabase Auth server), or null. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
});

export async function requireUser(next = "/today"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return user;
}

export const getMyDisplayName = cache(async (): Promise<string> => {
  const user = await getCurrentUser();
  if (!user) return "";
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  return (data?.display_name as string | undefined) ?? "";
});

/** The user's active household with its active members, or null if they have none. */
export const getHousehold = cache(async (): Promise<HouseholdContext | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();

  const { data: mine } = await supabase
    .from("household_members")
    .select("household_id, role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();
  if (!mine) return null;

  const [{ data: household }, { data: memberRows }] = await Promise.all([
    supabase.from("households").select("id, name, timezone").eq("id", mine.household_id).single(),
    supabase
      .from("household_members")
      .select("user_id, role, joined_at")
      .eq("household_id", mine.household_id)
      .eq("status", "active")
      .order("joined_at"),
  ]);
  if (!household) return null;

  const ids = (memberRows ?? []).map((m) => m.user_id as string);
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", ids);
  const names = new Map((profiles ?? []).map((p) => [p.id as string, (p.display_name as string) || "Unnamed"]));

  const members: Member[] = (memberRows ?? []).map((m) => ({
    userId: m.user_id as string,
    displayName: names.get(m.user_id as string) ?? "Unnamed",
    role: m.role as Member["role"],
    joinedAt: m.joined_at as string,
    isMe: m.user_id === user.id,
  }));

  return {
    user,
    household: household as HouseholdContext["household"],
    role: mine.role as HouseholdContext["role"],
    displayName: names.get(user.id) ?? "",
    members,
  };
});

/** For app pages: signed in AND in a household, otherwise redirect. */
export async function requireHousehold(next = "/today"): Promise<HouseholdContext> {
  await requireUser(next);
  const ctx = await getHousehold();
  if (!ctx) redirect("/onboarding");
  return ctx;
}

export type PendingInvite = { id: string; email: string; expiresAt: string };

/** Open invites. Only the creator gets rows back (enforced by RLS). */
export async function getPendingInvites(householdId: string): Promise<PendingInvite[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("invites")
    .select("id, email, expires_at")
    .eq("household_id", householdId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  return (data ?? []).map((i) => ({ id: i.id as string, email: i.email as string, expiresAt: i.expires_at as string }));
}
