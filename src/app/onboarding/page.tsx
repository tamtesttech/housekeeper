import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SimplePage } from "@/components/simple-page";
import { getHousehold, getMyDisplayName, requireUser } from "@/lib/data";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your household" };

export default function OnboardingPage() {
  return (
    <SimplePage
      title="Set up your household"
      description="Create a household, then invite your housemates from Settings."
    >
      <Suspense fallback={null}>
        <Content />
      </Suspense>
      <p className="mt-8 text-xs text-muted">
        Were you invited by a housemate? Open the invite link from their email or message instead, so you join
        their household.
      </p>
    </SimplePage>
  );
}

async function Content() {
  await requireUser("/onboarding");
  if (await getHousehold()) redirect("/today");
  return <OnboardingForm defaultName={await getMyDisplayName()} />;
}
