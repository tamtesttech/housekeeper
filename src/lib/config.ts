/**
 * Product-wide defaults. See docs/decisions.md for the reasoning.
 *
 * Timezone: every household will get its own `timezone` column (Chunk 1),
 * defaulting to this value. All due/overdue maths must take the timezone as
 * a parameter rather than reading this constant directly, so supporting
 * other time zones later is a settings change, not a rewrite.
 */
export const DEFAULT_TIMEZONE = "Europe/Helsinki";

/** Local time on the due date when an incomplete chore becomes overdue. */
export const DEFAULT_OVERDUE_TIME = "22:00";

export const STATUS_LABELS = {
  due_today: "Due today",
  upcoming: "Upcoming",
  completed: "Completed",
  overdue: "Overdue",
} as const;
