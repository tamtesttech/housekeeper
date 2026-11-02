import type { Metadata } from "next";
import { Suspense } from "react";
import { SimplePage } from "@/components/simple-page";
import { safeNextPath } from "@/lib/safe-redirect";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <SimplePage title="Sign in" description="We'll email you a code to sign in. No password needed.">
      <Suspense fallback={null}>
        <Form searchParams={searchParams} />
      </Suspense>
    </SimplePage>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const linkFailed = params.error === "link";
  return (
    <>
      {linkFailed ? (
        <p role="alert" className="mb-4 rounded-xl bg-overdue-surface px-3.5 py-2.5 text-sm text-overdue">
          That sign-in link didn&apos;t work. It may have expired or already been used. Request a new code below.
        </p>
      ) : null}
      <SignInForm next={next} />
    </>
  );
}
