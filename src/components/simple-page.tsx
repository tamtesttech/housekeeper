/** Centered single-card layout for sign-in, onboarding and invites. */
export function SimplePage({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <p className="mb-8 text-base font-semibold tracking-tight">Housekeeper</p>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description ? <div className="mt-2 text-sm text-muted">{description}</div> : null}
      <div className="mt-6">{children}</div>
    </main>
  );
}
