# TolcLab — Learning Profile

## Scope

This schema stores the preferences collected by the first-run onboarding. It is intentionally separate from the legacy TOLC tables and does not migrate, rename, or delete existing user records.

## Data model

- `learning_profiles`: one row per authenticated Supabase user; stores the primary learning goal and optional education context.
- `learning_profile_subjects`: one row per selected subject, linked to the profile and uniquely keyed by user + subject slug.

The authenticated Supabase user ID is the ownership key. Row Level Security is enabled on both tables, and each policy limits access to `auth.uid()`.

## Onboarding field mapping

| UI field | Database field |
| --- | --- |
| Goal | `learning_profiles.primary_goal` |
| Education context | `learning_profiles.education_context` |
| Course name | `learning_profiles.course_name` |
| Course year | `learning_profiles.course_year` |
| Other context | `learning_profiles.other_context` |
| Selected subjects | `learning_profile_subjects` rows |
| Completion timestamp | `learning_profiles.onboarding_completed_at` |

Subject categories are stored with each subject so the taxonomy can evolve without constraining the platform to a fixed test or course.

## Deployment sequence

1. Confirm the target Supabase project is the existing TolcLab project.
2. Apply all four migrations in order: `202612130001_create_learning_profile.sql`, `202612130002_save_learning_profile_rpc.sql`, `202612130003_link_legacy_accounts.sql`, then `202612130004_verify_legacy_account.sql`.
3. Configure Supabase Auth → URL Configuration by adding `https://tolclab-web-production.up.railway.app/auth/callback` to the allowed Redirect URLs. Keep the existing Site URL and `tolclab.it` unchanged until the final launch.
4. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. These are public client configuration values; never place a service-role key in browser code.
5. The Next.js app now includes Supabase SSR session handling, `/login` registration/sign-in, `/auth/callback`, protected routes, and `/api/onboarding`. Existing legacy users can verify their old credentials server-side on first login and receive a new Supabase Auth identity; a separate `legacy_account_links` table maps the new identity to the old `utenti.id` without modifying legacy user or history rows. The legacy verification function returns only a boolean and limits attempts per email.
6. On completion, the server calls `save_learning_profile`, which atomically upserts the profile and replaces the user's selected subject rows under RLS.
7. The dashboard reads the saved goal and subjects after login and displays them in the overview.

## Important

All four migrations are committed but have not been applied to Supabase. Supabase public environment variables are configured on the Railway preview service. Supabase Auth redirect allowlist and email confirmation behavior still need verification in the Supabase dashboard. The onboarding flow can persist only after both migrations are applied.

Legacy tables such as `utenti` and `user_history`, plus the original TOLC question data, remain untouched.
