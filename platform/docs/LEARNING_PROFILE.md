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
2. Review and apply `supabase/migrations/202612130001_create_learning_profile.sql` in that project.
3. Configure the Next.js app with the Supabase project URL and publishable/anon key as environment variables. Never place a service-role key in browser code.
4. Add Supabase SSR authentication and a server-side onboarding save endpoint.
5. On completion, upsert the profile and replace the user's selected subject rows in a transaction/RPC.
6. Read the profile after login to personalize the dashboard.

## Important

The migration is committed but has not been applied to Supabase. The Next.js app currently has no authentication integration, Supabase SDK dependency, or environment configuration. The onboarding page remains a frontend prototype until those pieces are configured and tested.

Legacy tables such as `utenti` and `user_history`, plus the original TOLC question data, remain untouched.
