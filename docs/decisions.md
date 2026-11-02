# Product decisions

Decisions that clarify or extend the PRD. Add new ones at the bottom.

## 1. Time zones

- **Default:** `Europe/Helsinki` (`DEFAULT_TIMEZONE` in `src/lib/config.ts`).
- **Later:** households in many time zones. To keep that cheap:
  - `households` gets a `timezone` column (IANA name), defaulting to `Europe/Helsinki` (Chunk 1).
  - All timestamps are stored as UTC (`timestamptz`).
  - Due/overdue calculations always take the household's timezone as an argument
    (`zonedTimeToUtc`, `localDate` in `src/lib/time.ts`) and never assume one.
  - The daily job runs **hourly** rather than once a day, and processes each household
    whose local time has reached the relevant point. One schedule then works for every time zone.

## 2. When a chore becomes overdue

- The user chooses a date and time; the default is **22:00 local time on the due date**.
- Model: each occurrence stores `due_on` (local date) and `overdue_at` (UTC instant).
  `overdue_at` is calculated from the due date + overdue time + household timezone when the
  occurrence is created, and the user may edit it on that occurrence.
- Each chore template stores a default `overdue_time` (`22:00`), copied to new occurrences.
- Status labels:
  - **Upcoming:** due date is after today (household local date).
  - **Due today:** due date is today and `now < overdue_at`.
  - **Overdue:** incomplete and `now >= overdue_at`.
  - **Completed:** has a completion record.
- The due-date reminder is sent on the morning of the due date; the overdue reminder at `overdue_at`.

## 3. New members and the rotation

- A new member joins the rotation from the **next newly generated occurrence**.
  Existing occurrences, automatic or manual, are not reshuffled.
- New members are added to the end of the rotation order.

## 4. Frequencies (MVP)

Daily, weekly, every 2 weeks, monthly. No custom intervals yet.

## 5. Sign-in by emailed code

Sign-in emails contain a **6-digit code** to type into the app, plus a backup link. Plain magic
links fail on phones when the email app opens the link in a different browser, and some email
scanners use links up by pre-opening them. The backup link uses a token hash, so it works in any browser.

## 6. Invitations

- Only the household creator can invite, remove members or delete the household.
- An invite is bound to one email address: it can only be accepted by someone signed in with that address.
- Invites expire after 7 days and work once. A new invite to the same address cancels the old one.
- The link is shown once to the creator (so it can be shared by message) and emailed when Resend is set up.
- A removed member keeps their history and can be invited back.
