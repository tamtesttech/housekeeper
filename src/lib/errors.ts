const GENERIC = "Something went wrong. Please try again.";

/**
 * Turn a database error into something safe to show. Only errors we raise
 * ourselves (SQLSTATE starting with "HK") are shown; everything else is
 * logged on the server and replaced with a generic message.
 */
export function userMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (error?.code?.startsWith("HK") && error.message) return error.message;
  if (error) console.error("[housekeeper] unexpected error", { code: error.code, message: error.message });
  return GENERIC;
}

export type FormState = { error?: string; ok?: string } | undefined;
