import "server-only";
import { z } from "zod";
import { parse } from "./env";

/**
 * Server-only secrets. The `server-only` import makes the build fail if any
 * client component imports this file, so these can never reach the browser.
 *
 * Email and cron values are optional until Chunk 5 builds reminders.
 */
const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  CRON_SECRET: z.string().min(32, "CRON_SECRET must be at least 32 characters").optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= parse(serverSchema, process.env);
  return cached;
}
