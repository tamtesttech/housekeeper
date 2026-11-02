import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui";
import { requireHousehold } from "@/lib/data";

export const metadata: Metadata = { title: "Household" };

export default function HouseholdPage() {
  return (
    <Suspense fallback={<PageHeader title="Household" />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { household, members } = await requireHousehold("/household");
  return (
    <>
      <PageHeader title={household.name} description="Members, shared chores and recent completions." />
      <div className="space-y-4">
        <Card title={`Members (${members.length})`}>
          <ul className="divide-y divide-border">
            {members.map((m) => (
              <li key={m.userId} className="flex min-h-11 items-center gap-3 py-2 text-sm">
                <span
                  aria-hidden
                  className="flex size-8 items-center justify-center rounded-full bg-accent/10 text-xs font-semibold text-accent"
                >
                  {m.displayName.slice(0, 1).toUpperCase()}
                </span>
                <span>
                  {m.displayName}
                  {m.isMe ? <span className="text-muted"> (you)</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <EmptyState>No chores yet. Chore setup arrives in the next update.</EmptyState>
      </div>
    </>
  );
}
