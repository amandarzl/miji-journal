-- 012: pets.gender, shown as He/Him or She/Her on the pet passport. NULL = not recorded.
-- Safe to re-run.
ALTER TABLE public.pets ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE public.pets DROP CONSTRAINT IF EXISTS pets_gender_check;
ALTER TABLE public.pets ADD CONSTRAINT pets_gender_check CHECK (gender IS NULL OR gender IN ('male', 'female'));

-- Refresh the API's schema cache so the app sees the new column immediately
NOTIFY pgrst, 'reload schema';
