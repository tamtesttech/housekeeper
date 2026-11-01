import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Household" };

export default function HouseholdPage() {
  return (
    <>
      <PageHeader title="Household" description="Members, shared chores and recent completions." />
      <EmptyState>No household yet.</EmptyState>
    </>
  );
}
