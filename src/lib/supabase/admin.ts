import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";

/**
 * Privileged Supabase client. BYPASSES row-level security.
 *
 * Only for trusted server code with no user session: the cron job
 * (generating occurrences, sending reminders) and invite acceptance.
 * Never use it to serve a user request without checking membership first.
 */
export function createAdminClient() {
  return createClient(publicEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
