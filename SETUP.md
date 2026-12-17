# ELIS-McCORNIEL CONSULT LTD — Deployment & Setup Guide

## 1. Supabase Project Configuration
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. In the Supabase SQL Editor (or via Supabase CLI `supabase db push`), run the migrations in exact order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_storage_buckets.sql`
3. Enable Email/Password authentication in **Authentication -> Providers**. Disable public Admin self-registration (enforced by application and RLS).
4. Copy your project's URL, `anon` key, and `service_role` key into your environment secrets.

## 2. Environment Variables
Configure the following in AI Studio Secrets / `.env` / Vercel Environment Variables:
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase public anonymous key
- `SUPABASE_URL` — Supabase project URL (server-side)
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server-side ONLY, never expose to client)
- `SASUSYNC_API_KEY` — SasuSync API key (server-side ONLY)
- `SASUSYNC_WEBHOOK_SECRET` — SasuSync HMAC-SHA256 webhook signing secret (server-side ONLY)
- `SASUSYNC_BASE_URL` — `https://sms.sasusync.com`
- `SASUSYNC_SENDER_ID` — Approved company Sender ID from SasuSync
- `SASUSYNC_MODE` — `sandbox` for verification, `production` when live
- `APP_URL` — Public base URL (used for staff activation links)
- `APP_TIMEZONE` — `Africa/Accra`

## 3. Initial Super Administrator Provisioning
1. Once Supabase credentials are configured, navigate to `/portal/login` and select **Initial Administrator Setup** (or `/portal/setup`).
2. When no `super_admin` or `admin` exists yet in `public.profiles`, the server endpoint `/api/admin/bootstrap` securely creates the first Super Administrator via `supabase.auth.admin.createUser` and locks itself permanently once an administrator exists.

## 4. Supabase Edge Functions & SasuSync SMS
Deploy the functions located in `supabase/functions/`:
- `sasusync-dispatch`
- `sasusync-webhook`
- `staff-activation`
- `scheduled-reminders`

Register your webhook URL in the SasuSync dashboard pointing to `/api/webhooks/sasusync` (or the `sasusync-webhook` Edge Function URL) so delivery statuses (`sent`, `delivered`, `failed`, `expired`) and low-balance alerts update automatically.

## 5. Vercel Dashboard Hosting (No CLI Required) & PWA Installation
1. Push your repository to GitHub/GitLab/Bitbucket and click **Add New... → Project** in the Vercel Dashboard.
2. Vercel automatically detects `vercel.json` (**Framework Preset**: `Vite`, **Build Command**: `npm run build`, **Output Directory**: `dist`) and deploys `api/index.ts` as your Serverless API.
3. Add your Environment Variables in **Project Settings → Environment Variables** (select **Production** and **Preview**):
   - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY` (optional, for Admin Compliance Search)
   - `SASUSYNC_API_KEY`, `SASUSYNC_WEBHOOK_SECRET`, `SASUSYNC_SENDER_ID`, `SASUSYNC_MODE` (optional, for SMS notifications)
4. Click **Deploy** (or **Redeploy** after adding variables).
5. Installability: Android & Desktop Chrome support direct install via the in-app **Install App** button. iOS Safari users receive step-by-step **Add to Home Screen** instructions.

