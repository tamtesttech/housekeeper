# Supabase setup

One-time settings for each Supabase project (dev now, prod later).
Local development uses `supabase/config.toml`, which already contains all of this.

## 1. Redirect URLs

**Authentication → URL Configuration**

- **Site URL:** the app's public address, e.g. `https://housekeeper-teal.vercel.app`
- **Redirect URLs:**
  - `https://housekeeper-teal.vercel.app/**`
  - `https://housekeeper-*-tam-7673.vercel.app/**` (preview deployments)
  - `http://localhost:3000/**`

## 2. Sign-in email shows a 6-digit code

**Authentication → Emails → Templates.** Change both **Magic Link** and **Confirm signup**:

- **Subject:** `Your Housekeeper sign-in code`
- **Body:** paste the contents of [`supabase/templates/sign-in-code.html`](../supabase/templates/sign-in-code.html)

Also check **Authentication → Sign In / Providers → Email**: *Email OTP Length* is 6.

## 3. Database tables and security rules

Run every file in `supabase/migrations/`, oldest first, in **SQL Editor → New query → paste → Run**.
Each file only needs to run once per project.

## 4. Email delivery (needed before inviting real housemates)

Supabase's built-in email service only sends to members of your Supabase organization and
only a few emails per hour. Before other people can sign in, connect Resend:

1. Verify a domain you own in Resend.
2. **Authentication → Emails → SMTP Settings**: enable custom SMTP with Resend's SMTP details
   (host `smtp.resend.com`, port `465`, user `resend`, password = a Resend API key).
3. In Vercel, set `RESEND_API_KEY` and `EMAIL_FROM` so invites are emailed too.

Until then, invite links can be copied from Settings and shared by message.
