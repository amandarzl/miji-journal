-- 004_backfill_profiles.sql
-- pets.owner_id references profiles(id). Accounts created before the on_auth_user_created trigger existed
-- have no profile row, which makes "Add a pet" fail with a foreign-key error. Create any missing rows.
INSERT INTO public.profiles (id, email, full_name, avatar_url)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
  u.raw_user_meta_data->>'avatar_url'
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id);
