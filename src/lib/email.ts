import "server-only";
import { serverEnv } from "@/lib/env.server";

/**
 * Sends an invitation email through Resend, if it is configured.
 * Returns false when email isn't set up yet; the creator can still copy
 * the invite link and share it themselves.
 */
export async function sendInviteEmail(opts: {
  to: string;
  inviterName: string;
  householdName: string;
  link: string;
}): Promise<boolean> {
  const { RESEND_API_KEY, EMAIL_FROM } = serverEnv();
  if (!RESEND_API_KEY || !EMAIL_FROM) return false;

  const subject = `${opts.inviterName} invited you to ${opts.householdName} on Housekeeper`;
  const text = [
    `${opts.inviterName} invited you to join "${opts.householdName}" on Housekeeper, to share chores fairly.`,
    "",
    `Accept the invite: ${opts.link}`,
    "",
    "The link works once and expires in 7 days. If you weren't expecting this, you can ignore this email.",
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM, to: [opts.to], subject, text }),
    });
    if (!res.ok) {
      console.error("[housekeeper] invite email failed", { status: res.status });
      return false;
    }
    return true;
  } catch (err) {
    console.error("[housekeeper] invite email failed", { message: (err as Error).message });
    return false;
  }
}
