import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, SubmitButton } from "@/components/ui";
import { DEFAULT_OVERDUE_TIME } from "@/lib/config";
import { getPendingInvites, requireHousehold } from "@/lib/data";
import { removeMember, revokeInvite, signOut } from "./actions";
import { DeleteHouseholdForm, HouseholdNameForm, InviteForm, NameForm } from "./forms";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Household, invitations and account." />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { user, household, role, displayName, members } = await requireHousehold("/settings");
  const isCreator = role === "creator";
  const invites = isCreator ? await getPendingInvites(household.id) : [];
  const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: household.timezone });

  return (
    <div className="space-y-4">
      <Card title="Household">
        {isCreator ? (
          <HouseholdNameForm defaultValue={household.name} />
        ) : (
          <p className="text-sm">{household.name}</p>
        )}
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Time zone</dt>
            <dd>{household.timezone}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Chores become overdue at</dt>
            <dd>{DEFAULT_OVERDUE_TIME}</dd>
          </div>
        </dl>
      </Card>

      <Card title="Members">
        <ul className="divide-y divide-border">
          {members.map((m) => (
            <li key={m.userId} className="flex min-h-12 items-center justify-between gap-3 py-2">
              <span className="text-sm">
                {m.displayName}
                {m.isMe ? <span className="text-muted"> (you)</span> : null}
                {m.role === "creator" ? <span className="ml-2 text-xs text-muted">Creator</span> : null}
              </span>
              {isCreator && !m.isMe ? (
                <form action={removeMember}>
                  <input type="hidden" name="userId" value={m.userId} />
                  <SubmitButton
                    variant="quiet"
                    pendingText="Removing…"
                    confirm={`Remove ${m.displayName} from ${household.name}? They will lose access straight away.`}
                  >
                    Remove
                  </SubmitButton>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>

      {isCreator ? (
        <Card title="Invite a housemate">
          <InviteForm />
          {invites.length > 0 ? (
            <div className="mt-5">
              <h3 className="mb-1 text-sm font-medium">Open invites</h3>
              <ul className="divide-y divide-border">
                {invites.map((i) => (
                  <li key={i.id} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate">
                      {i.email}
                      <span className="block text-xs text-muted">Expires {dateFmt.format(new Date(i.expiresAt))}</span>
                    </span>
                    <form action={revokeInvite}>
                      <input type="hidden" name="id" value={i.id} />
                      <SubmitButton variant="quiet" pendingText="Cancelling…">
                        Cancel
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      ) : null}

      <Card title="You">
        <NameForm defaultValue={displayName} />
        <p className="mt-4 text-sm text-muted">Signed in as {user.email}</p>
        <form action={signOut} className="mt-3">
          <SubmitButton variant="secondary" pendingText="Signing out…">
            Sign out
          </SubmitButton>
        </form>
      </Card>

      {isCreator ? (
        <Card title="Delete household">
          <DeleteHouseholdForm householdName={household.name} />
        </Card>
      ) : null}
    </div>
  );
}
