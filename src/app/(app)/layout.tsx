import { Nav } from "@/components/nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <span className="text-base font-semibold tracking-tight">Housekeeper</span>
          <div className="hidden md:block">
            <Nav />
          </div>
        </div>
      </header>
      {/* Bottom padding leaves room for the phone tab bar. */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-28 md:pb-12">{children}</main>
      <div className="md:hidden">
        <Nav />
      </div>
    </div>
  );
}
