// Plain module (not "use client") so both server and client components can use these.
const base =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50";

export const buttonStyles = {
  primary: `${base} bg-accent text-accent-foreground hover:opacity-90`,
  secondary: `${base} border border-border bg-surface text-foreground hover:bg-background`,
  danger: `${base} border border-overdue/40 text-overdue hover:bg-overdue-surface`,
  quiet: "text-sm font-medium text-accent underline-offset-4 hover:underline disabled:opacity-50",
};
