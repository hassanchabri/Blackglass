# BLACKGLASS staging deployment

This guide deploys the feature branch to a separate GitHub Pages preview. It does not publish the production branch.

## 1. Enable the Pages target

In the GitHub repository, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.

The repository currently has GitHub Pages disabled. The deployment workflow cannot publish until this setting is enabled.

## 2. Add public staging frontend variables

Open **Settings → Secrets and variables → Actions → Variables** and create:

| Variable | Value |
|---|---|
| `STAGING_SUPABASE_URL` | `https://mwfwyaylduumakeswfaz.supabase.co` |
| `STAGING_SUPABASE_PUBLISHABLE_KEY` | The staging project's active `sb_publishable_` key from Supabase → Project Settings → API Keys |

The publishable key is designed for browser use. Never put a Supabase service-role key, database password, Paystack secret, or webhook signing secret in these variables.

## 3. Configure Supabase Auth URLs

In the **BLACKGLASS-STAGING** Supabase project, open **Authentication → URL Configuration**.

Set the Site URL to:

`https://hassanchabri.github.io/Blackglass/`

Add this redirect URL:

`https://hassanchabri.github.io/Blackglass/**`

Keep production URLs in the production project only. Do not change production Auth settings for this preview.

## 4. Run the staging deployment

After steps 1–3, open **Actions → Deploy BLACKGLASS staging → Run workflow** and select branch `architecture/react-typescript-foundation`.

The workflow installs dependencies, runs type-checks and tests, builds with the staging Supabase URL and deploys only the generated static frontend to GitHub Pages.

Expected preview URL:

`https://hassanchabri.github.io/Blackglass/`

## 5. Configure Paystack test mode (manual secret entry required)

Paystack test credentials must be generated in the user's own Paystack dashboard. They cannot be created by this repository or by Supabase.

In the Paystack dashboard, switch to **Test Mode** and copy the test secret key. Never use the live secret key for staging.

In Supabase **BLACKGLASS-STAGING → Edge Functions → Secrets**, set:

- `PAYSTACK_SECRET_KEY` = the Paystack **test** secret key
- `APP_URL` = `https://hassanchabri.github.io/Blackglass/`

The deployed Paystack functions already use the standard Supabase server environment variables `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Do not copy those values into frontend files or GitHub variables.

Configure the Paystack test webhook URL as:

`https://mwfwyaylduumakeswfaz.supabase.co/functions/v1/paystack-webhook`

Use the test-mode webhook/signature configuration from the same Paystack test account. Do not configure the production Paystack webhook to point to staging.

## Safety boundaries

- This is a staging-only preview.
- Do not add secrets to source files, README files, browser variables, screenshots or chat.
- No production project settings, payment keys, Edge Functions, schedules or website hosting are changed by this workflow.
- Scanning and scheduled execution remain disabled pending a safe egress proxy.
- Legal pages remain draft templates pending operator details and legal review.
