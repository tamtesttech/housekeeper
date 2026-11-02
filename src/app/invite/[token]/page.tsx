import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { SimplePage } from "@/components/simple-page";
import { buttonStyles } from "@/components/button-styles";
import { SubmitButton } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, getHousehold, getMyDisplayName } from "@/lib/data";
import { hashInviteToken, isWellFormedInviteToken } from "@/lib/invite-token";
import { AcceptForm } from "./accept-form";
import { signOutAndRetry } from "./actions";

export const metadata: Metadata = { title: "Join a household", robots: { index: false } };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <Suspense fallback={<SimplePage title="Join a household">{null}</SimplePage>}>
      <Content params={params} />
    </Suspense>
  );
}

type InviteInfo = { household_name: string; invited_by: string; email: string; status: string };

async function Content({ params }: { params: PageProps<"/invite/[token]">["params"] }) {
  const { token } = await params;

  let invite: InviteInfo | null = null;
  if (isWellFormedInviteToken(token)) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_invite", { p_token_hash: hashInviteToken(token) });
    invite = ((data as InviteInfo[] | null) ?? [])[0] ?? null;
  }

  if (!invite) {
    return (
      <SimplePage title="Invite not found" description="This invite link isn't valid. Check you copied the whole link.">
        <Link href="/today" className={buttonStyles.secondary}>
          Go to Housekeeper
        </Link>
      </SimplePage>
    );
  }

  if (invite.status !== "valid") {
    const why = { expired: "has expired", used: "has already been used", revoked: "was cancelled" }[invite.status] ?? "can't be used";
    return (
      <SimplePage title="This invite can't be used" description={`This invite ${why}. Ask ${invite.invited_by} to send you a new one.`}>
        <Link href="/today" className={buttonStyles.secondary}>
          Go to Housekeeper
        </Link>
      </SimplePage>
    );
  }

  const title = `Join ${invite.household_name}`;
  const description = `${invite.invited_by} invited you to share chores in "${invite.household_name}".`;
  const user = await getCurrentUser();

  if (!user) {
    return (
      <SimplePage title={title} description={description}>
        <p className="mb-4 text-sm">
          Sign in with <span className="font-medium">{invite.email}</span> to accept. We&apos;ll email you a code.
        </p>
        <Link href={`/sign-in?next=${encodeURIComponent(`/invite/${token}`)}`} className={`${buttonStyles.primary} w-full`}>
          Continue
        </Link>
      </SimplePage>
    );
  }

  if (user.email.toLowerCase() !== invite.email) {
    return (
      <SimplePage title={title} description={description}>
        <p className="mb-4 text-sm">
          This invite was sent to <span className="font-medium">{invite.email}</span>, but you&apos;re signed in as{" "}
          <span className="font-medium">{user.email}</span>.
        </p>
        <form action={signOutAndRetry}>
          <input type="hidden" name="token" value={token} />
          <SubmitButton className="w-full">Sign in as {invite.email}</SubmitButton>
        </form>
      </SimplePage>
    );
  }

  if (await getHousehold()) {
    return (
      <SimplePage
        title="You're already in a household"
        description="For now, you can belong to one household at a time. Ask your current household's creator to remove you first."
      >
        <Link href="/today" className={buttonStyles.secondary}>
          Go to my household
        </Link>
      </SimplePage>
    );
  }

  return (
    <SimplePage title={title} description={description}>
      <AcceptForm token={token} defaultName={await getMyDisplayName()} />
    </SimplePage>
  );
}
