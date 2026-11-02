"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/data";
import { userMessage, type FormState } from "@/lib/errors";

export async function createHousehold(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser("/onboarding");
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_household", {
    p_name: String(formData.get("household") ?? ""),
    p_display_name: String(formData.get("name") ?? ""),
  });
  if (error) return { error: userMessage(error) };
  redirect("/today");
}
