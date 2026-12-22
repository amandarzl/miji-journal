-- 010: first-run setup flag.
--   profiles.onboarded_at : when the user finished (or skipped through) the setup screens; NULL = show setup.
-- Every profile that exists when this first runs is marked as already set up, so current users go straight to Home.
-- (Adding a column with DEFAULT now() fills the existing rows once; dropping the default makes new sign-ups NULL.)
-- Safe to re-run: on later runs the column already exists, so nothing is changed.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarded_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.profiles ALTER COLUMN onboarded_at DROP DEFAULT;
