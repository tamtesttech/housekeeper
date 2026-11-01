import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { DEFAULT_OVERDUE_TIME, DEFAULT_TIMEZONE } from "@/lib/config";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Household, invitations, reminders and account." />
      <dl className="divide-y divide-border rounded-2xl border border-border bg-surface text-sm">
        <Row label="Time zone" value={DEFAULT_TIMEZONE} />
        <Row label="Chores become overdue at" value={DEFAULT_OVERDUE_TIME} />
      </dl>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
