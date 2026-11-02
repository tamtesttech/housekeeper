/**
 * Only allow redirects to paths on this site, so a crafted sign-in link
 * can't send someone to another website after they sign in.
 */
export function safeNextPath(next: unknown, fallback = "/today"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(next)) return fallback;
  return next;
}
