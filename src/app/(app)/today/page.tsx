import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { requireHousehold } from "@/lib/data";

export const metadata: Metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <>
      <PageHeader
        title="Today"
        description="Your due and overdue chores."
        action={
          <button
            type="button"
            disabled
            title="Coming in the next update"
            className="min-h-11 rounded-full bg-accent px-4 text-sm font-medium text-accent-foreground disabled:opacity-50"
          >
            Add chore
          </button>
        }
      />
      <Suspense fallback={<EmptyState>Loading…</EmptyState>}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { displayName, household } = await requireHousehold("/today");
  return (
    <EmptyState>
      Hi {displayName || "there"}, nothing due today in {household.name}. Chores arrive in the next update.
    </EmptyState>
  );
}
