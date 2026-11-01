import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";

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
            className="min-h-11 rounded-full bg-accent px-4 text-sm font-medium text-accent-foreground disabled:opacity-50"
          >
            Add chore
          </button>
        }
      />
      <EmptyState>Nothing due today. Chores arrive once your household is set up.</EmptyState>
    </>
  );
}
