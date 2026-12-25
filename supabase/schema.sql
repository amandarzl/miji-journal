-- ==========================================================================================
-- miji full schema  (current design = schema + migrations 001-004 folded in)
--
-- !! DESTRUCTIVE: this script DROPS every table below and recreates it. Use it only for a
-- !! brand-new/empty project or a deliberate reset. To update an EXISTING database that
-- !! already has data, run the newer files in supabase/migrations in order instead.
-- ==========================================================================================

-- Safety guard: refuse to run (and so refuse to delete anything) when the database already holds pets or care entries.
DO $$
DECLARE
  has_rows BOOLEAN;
BEGIN
  IF to_regclass('public.pets') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.pets)' INTO has_rows;
    IF has_rows THEN
      RAISE EXCEPTION 'schema.sql would delete your existing data (public.pets is not empty). To update an existing database run the newer files in supabase/migrations instead.';
    END IF;
  END IF;
  IF to_regclass('public.care_logs') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.care_logs)' INTO has_rows;
    IF has_rows THEN
      RAISE EXCEPTION 'schema.sql would delete your existing data (public.care_logs is not empty). To update an existing database run the newer files in supabase/migrations instead.';
    END IF;
  END IF;
END
$$;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Clean slate: Drop existing triggers, functions, and tables in reverse dependency order
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();
DROP FUNCTION IF EXISTS public.has_pet_access(UUID);

DROP TABLE IF EXISTS public.pet_moments CASCADE;
DROP TABLE IF EXISTS public.pet_collections CASCADE;
DROP TABLE IF EXISTS public.pet_goals CASCADE;
DROP TABLE IF EXISTS public.appointments CASCADE;
DROP TABLE IF EXISTS public.care_logs CASCADE;
DROP TABLE IF EXISTS public.pet_members CASCADE;
DROP TABLE IF EXISTS public.pets CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- ==========================================
-- 1. PROFILES TABLE & AUTH TRIGGER
-- ==========================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  full_name TEXT,
  role TEXT CHECK (role IN ('owner', 'caretaker', 'vet')) DEFAULT 'owner',
  avatar_url TEXT,
  google_refresh_token TEXT,
  onboarded_at TIMESTAMPTZ, -- NULL = the user still has to go through first-run setup
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatically create a profile row when a new user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ==========================================
-- 2. PETS TABLE
-- ==========================================
CREATE TABLE public.pets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  species TEXT NOT NULL,
  gender TEXT CONSTRAINT pets_gender_check CHECK (gender IS NULL OR gender IN ('male', 'female')),
  breed TEXT,
  date_of_birth DATE,
  weight_kg NUMERIC(5, 2),
  microchip_id TEXT,
  avatar_url TEXT,
  medical_notes TEXT,
  diet TEXT,
  vet_name TEXT,
  insurance TEXT,
  rabies_status TEXT CHECK (rabies_status IS NULL OR rabies_status IN ('vaccinated', 'not_vaccinated', 'unknown')),
  rabies_date DATE,
  temperament TEXT CHECK (temperament IS NULL OR char_length(temperament) <= 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 3. PET MEMBERS (Multi-user sharing roles)
-- ==========================================
CREATE TABLE public.pet_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'caretaker', 'vet')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(pet_id, user_id)
);

-- ==========================================
-- 4. DAILY CARE JOURNAL LOGS
--    amount: minutes for walk/sleep, count for meal, kg for weight, NULL otherwise
-- ==========================================
CREATE TABLE public.care_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  logged_by UUID DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN (
    'walk', 'meal', 'sleep', 'health', 'weight',
    'feeding', 'medication', 'symptom', 'grooming'
  )),
  amount NUMERIC(8, 2) CHECK (amount IS NULL OR amount >= 0),
  notes TEXT,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 5. APPOINTMENTS (Synced with Google Calendar)
--    reminder_minutes: minutes before start to notify; NULL = no reminder
--    place_*: optional pet store / vet picked on the map
-- ==========================================
CREATE TABLE public.appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  google_event_id TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  reminder_minutes INT DEFAULT 60 CHECK (reminder_minutes IS NULL OR reminder_minutes BETWEEN 0 AND 10080),
  place_name TEXT,
  place_address TEXT,
  place_lat DOUBLE PRECISION CHECK (place_lat IS NULL OR place_lat BETWEEN -90 AND 90),
  place_lon DOUBLE PRECISION CHECK (place_lon IS NULL OR place_lon BETWEEN -180 AND 180),
  place_phone TEXT,
  place_website TEXT,
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 6. PET GOALS (daily targets, one row per pet)
-- ==========================================
CREATE TABLE public.pet_goals (
  pet_id UUID PRIMARY KEY REFERENCES public.pets(id) ON DELETE CASCADE,
  activity_minutes INT NOT NULL DEFAULT 30 CHECK (activity_minutes BETWEEN 0 AND 1440),
  meals INT NOT NULL DEFAULT 2 CHECK (meals BETWEEN 0 AND 99),
  sleep_minutes INT NOT NULL DEFAULT 600 CHECK (sleep_minutes BETWEEN 0 AND 1440),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 7. PERFORMANCE INDEXES
-- ==========================================
CREATE INDEX idx_pets_owner_id ON public.pets(owner_id);
CREATE INDEX idx_pet_members_user_id ON public.pet_members(user_id);
CREATE INDEX idx_care_logs_pet_id ON public.care_logs(pet_id);
CREATE INDEX idx_care_logs_pet_logged_at ON public.care_logs(pet_id, logged_at DESC);
CREATE INDEX idx_appointments_pet_id ON public.appointments(pet_id);

-- ==========================================
-- 8. ROW-LEVEL SECURITY (RLS) & HELPERS
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_goals ENABLE ROW LEVEL SECURITY;

-- Helper function to check pet access safely without RLS recursion
CREATE OR REPLACE FUNCTION public.has_pet_access(target_pet_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.pets WHERE id = target_pet_id AND owner_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.pet_members WHERE pet_id = target_pet_id AND user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- PROFILES POLICIES
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- PETS POLICIES
-- owner_id is checked directly so INSERT ... RETURNING works (has_pet_access cannot see the row being inserted)
CREATE POLICY "Pet access policy" ON public.pets FOR SELECT USING (owner_id = auth.uid() OR public.has_pet_access(id));
CREATE POLICY "Owner pet insert" ON public.pets FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Owner pet update" ON public.pets FOR UPDATE USING (auth.uid() = owner_id);
CREATE POLICY "Owner pet delete" ON public.pets FOR DELETE USING (auth.uid() = owner_id);

-- PET MEMBERS POLICIES
CREATE POLICY "Member view pet members" ON public.pet_members FOR SELECT USING (public.has_pet_access(pet_id));
CREATE POLICY "Owner manage pet members" ON public.pet_members FOR ALL USING (EXISTS (SELECT 1 FROM public.pets WHERE id = pet_id AND owner_id = auth.uid()));

-- CARE LOGS POLICIES
CREATE POLICY "Care log access" ON public.care_logs FOR SELECT USING (public.has_pet_access(pet_id));
CREATE POLICY "Care log insert" ON public.care_logs FOR INSERT WITH CHECK (public.has_pet_access(pet_id) AND logged_by = auth.uid());
CREATE POLICY "Care log update/delete" ON public.care_logs FOR UPDATE USING (auth.uid() = logged_by OR EXISTS (SELECT 1 FROM public.pets WHERE id = pet_id AND owner_id = auth.uid()));
CREATE POLICY "Care log delete" ON public.care_logs FOR DELETE USING (auth.uid() = logged_by OR EXISTS (SELECT 1 FROM public.pets WHERE id = pet_id AND owner_id = auth.uid()));

-- APPOINTMENTS POLICIES
CREATE POLICY "Appointments access" ON public.appointments FOR SELECT USING (public.has_pet_access(pet_id));
CREATE POLICY "Appointments insert" ON public.appointments FOR INSERT WITH CHECK (public.has_pet_access(pet_id));
CREATE POLICY "Appointments update" ON public.appointments FOR UPDATE USING (public.has_pet_access(pet_id));
CREATE POLICY "Appointments delete" ON public.appointments FOR DELETE USING (EXISTS (SELECT 1 FROM public.pets WHERE id = pet_id AND owner_id = auth.uid()));

-- New appointments cannot start in the past (migration 007).
CREATE OR REPLACE FUNCTION public.reject_past_appointment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.start_time < NOW() - INTERVAL '1 minute' THEN
    RAISE EXCEPTION 'Appointments cannot start in the past.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS appointments_no_past_insert ON public.appointments;
CREATE TRIGGER appointments_no_past_insert
  BEFORE INSERT ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.reject_past_appointment();

-- PET GOALS POLICIES
CREATE POLICY "Goals read" ON public.pet_goals FOR SELECT USING (public.has_pet_access(pet_id));
CREATE POLICY "Goals insert" ON public.pet_goals FOR INSERT WITH CHECK (public.has_pet_access(pet_id));
CREATE POLICY "Goals update" ON public.pet_goals FOR UPDATE USING (public.has_pet_access(pet_id));

-- ==========================================
-- 9. STORAGE POLICIES (bucket 'pet-assets' must exist: Storage -> New bucket)
-- ==========================================
DROP POLICY IF EXISTS "Authenticated users can upload pet assets" ON storage.objects;
DROP POLICY IF EXISTS "Public read access for pet assets" ON storage.objects;

CREATE POLICY "Authenticated users can upload pet assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'pet-assets');

CREATE POLICY "Public read access for pet assets"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'pet-assets');

-- ==========================================
-- 10. BACKFILL: profile rows for accounts that predate the signup trigger
--     (the table was just recreated empty, so every existing auth user needs one again)
-- ==========================================
INSERT INTO public.profiles (id, email, full_name, avatar_url, onboarded_at)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
  u.raw_user_meta_data->>'avatar_url',
  NOW() -- existing accounts skip first-run setup
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id);

-- ==========================================
-- 11. SAFETY AND BASICS (migration 010)
-- ==========================================
-- 010: safety and basics.
--   * Storage: pet photos can only be written inside the user's own folder (pet-assets/<user id>/...). Reading stays public.
--   * delete_my_account(): the signed-in user deletes their own account; everything they own cascades away.
--   * share_pet / remove_pet_member / list_pet_members: let a pet's owner share it with another miji user by email.
-- Safe to re-run.

-- ---------- Storage: own folder only ----------
DROP POLICY IF EXISTS "Authenticated users can upload pet assets" ON storage.objects;
DROP POLICY IF EXISTS "Pet assets: upload to own folder" ON storage.objects;
DROP POLICY IF EXISTS "Pet assets: update own folder" ON storage.objects;
DROP POLICY IF EXISTS "Pet assets: delete own folder" ON storage.objects;

CREATE POLICY "Pet assets: upload to own folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'pet-assets' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Pet assets: update own folder"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'pet-assets' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'pet-assets' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Pet assets: delete own folder"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'pet-assets' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Delete my account ----------
-- Deleting the auth user cascades to the profile and from there to the user's pets, logs, and appointments.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in.';
  END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;
REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- ---------- Share a pet ----------
CREATE OR REPLACE FUNCTION public.share_pet(p_pet_id UUID, p_email TEXT, p_role TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pets WHERE id = p_pet_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Only the owner can share this pet.';
  END IF;
  IF p_role NOT IN ('caretaker', 'vet') THEN
    RAISE EXCEPTION 'Role must be caretaker or vet.';
  END IF;
  SELECT id INTO target FROM public.profiles WHERE lower(email) = lower(trim(p_email));
  IF target IS NULL THEN
    RAISE EXCEPTION 'No miji account uses that email yet. Ask them to sign in to miji once first.';
  END IF;
  IF target = auth.uid() THEN
    RAISE EXCEPTION 'You already own this pet.';
  END IF;
  INSERT INTO public.pet_members (pet_id, user_id, role)
  VALUES (p_pet_id, target, p_role)
  ON CONFLICT (pet_id, user_id) DO UPDATE SET role = EXCLUDED.role;
END;
$$;
REVOKE ALL ON FUNCTION public.share_pet(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.share_pet(UUID, TEXT, TEXT) TO authenticated;

-- The owner can remove anyone; a member can remove themselves (leave the pet).
CREATE OR REPLACE FUNCTION public.remove_pet_member(p_pet_id UUID, p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in.';
  END IF;
  IF NOT (
    EXISTS (SELECT 1 FROM public.pets WHERE id = p_pet_id AND owner_id = auth.uid())
    OR p_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Only the owner can remove someone from this pet.';
  END IF;
  DELETE FROM public.pet_members WHERE pet_id = p_pet_id AND user_id = p_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.remove_pet_member(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_pet_member(UUID, UUID) TO authenticated;

-- Owner plus members of a pet, with names and emails (profiles are otherwise private to each user).
CREATE OR REPLACE FUNCTION public.list_pet_members(p_pet_id UUID)
RETURNS TABLE (member_id UUID, member_email TEXT, member_name TEXT, member_role TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_pet_access(p_pet_id) THEN
    RAISE EXCEPTION 'No access to this pet.';
  END IF;
  RETURN QUERY
    SELECT o.id, o.email, o.full_name, 'owner'::TEXT
    FROM public.pets t JOIN public.profiles o ON o.id = t.owner_id
    WHERE t.id = p_pet_id
    UNION ALL
    SELECT u.id, u.email, u.full_name, m.role
    FROM public.pet_members m JOIN public.profiles u ON u.id = m.user_id
    WHERE m.pet_id = p_pet_id;
END;
$$;
REVOKE ALL ON FUNCTION public.list_pet_members(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_pet_members(UUID) TO authenticated;

-- ==========================================
-- PHOTO JOURNAL (migrations/012_moments.sql)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.pet_moments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  posted_by UUID DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  path TEXT NOT NULL,
  caption TEXT CHECK (char_length(caption) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pet_moments_pet_time ON public.pet_moments (pet_id, created_at DESC);
ALTER TABLE public.pet_moments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Moments read" ON public.pet_moments;
CREATE POLICY "Moments read" ON public.pet_moments FOR SELECT
  USING (public.has_pet_access(pet_id));

DROP POLICY IF EXISTS "Moments post" ON public.pet_moments;
CREATE POLICY "Moments post" ON public.pet_moments FOR INSERT
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND starts_with(path, pet_id::text || '/' || auth.uid()::text || '/')
  );

DROP POLICY IF EXISTS "Moments delete" ON public.pet_moments;
CREATE POLICY "Moments delete" ON public.pet_moments FOR DELETE
  USING (
    (posted_by = auth.uid() AND public.has_pet_access(pet_id))
    OR EXISTS (SELECT 1 FROM public.pets p WHERE p.id = pet_moments.pet_id AND p.owner_id = auth.uid())
  );

-- ---------- Storage ----------
INSERT INTO storage.buckets (id, name, public) VALUES ('pet-moments', 'pet-moments', false)
ON CONFLICT (id) DO UPDATE SET public = false;

-- The pet a file belongs to, from its first folder. NULL (no access) for anything that is not a pet id.
CREATE OR REPLACE FUNCTION public.moment_pet(object_name TEXT)
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT id FROM public.pets WHERE id::text = split_part(object_name, '/', 1) $$;

DROP POLICY IF EXISTS "Moment photos: read" ON storage.objects;
CREATE POLICY "Moment photos: read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'pet-moments' AND public.has_pet_access(public.moment_pet(name)));

DROP POLICY IF EXISTS "Moment photos: upload" ON storage.objects;
CREATE POLICY "Moment photos: upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'pet-moments'
    AND public.has_pet_access(public.moment_pet(name))
    AND split_part(name, '/', 2) = auth.uid()::text
  );

DROP POLICY IF EXISTS "Moment photos: delete" ON storage.objects;
CREATE POLICY "Moment photos: delete" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'pet-moments'
    AND public.has_pet_access(public.moment_pet(name))
    AND (
      split_part(name, '/', 2) = auth.uid()::text
      -- objects.name, because pets has a "name" column too
      OR EXISTS (SELECT 1 FROM public.pets p WHERE p.id = public.moment_pet(objects.name) AND p.owner_id = auth.uid())
    )
  );

-- ---------- Journal notes and collections (migrations/013_journal_notes.sql) ----------
CREATE TABLE IF NOT EXISTS public.pet_collections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS pet_collections_name ON public.pet_collections (pet_id, lower(name));
ALTER TABLE public.pet_collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Collections read" ON public.pet_collections;
CREATE POLICY "Collections read" ON public.pet_collections FOR SELECT USING (public.has_pet_access(pet_id));
DROP POLICY IF EXISTS "Collections add" ON public.pet_collections;
CREATE POLICY "Collections add" ON public.pet_collections FOR INSERT WITH CHECK (public.has_pet_access(pet_id));
DROP POLICY IF EXISTS "Collections delete" ON public.pet_collections;
CREATE POLICY "Collections delete" ON public.pet_collections FOR DELETE USING (public.has_pet_access(pet_id));

ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS title TEXT CHECK (char_length(title) <= 90);
-- Deleting a collection keeps its notes.
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS collection_id UUID REFERENCES public.pet_collections(id) ON DELETE SET NULL;
ALTER TABLE public.pet_moments ALTER COLUMN path DROP NOT NULL;

ALTER TABLE public.pet_moments DROP CONSTRAINT IF EXISTS pet_moments_caption_check;
ALTER TABLE public.pet_moments ADD CONSTRAINT pet_moments_caption_check CHECK (char_length(caption) <= 4000);
ALTER TABLE public.pet_moments DROP CONSTRAINT IF EXISTS pet_moments_not_empty;
ALTER TABLE public.pet_moments ADD CONSTRAINT pet_moments_not_empty CHECK (path IS NOT NULL OR title IS NOT NULL OR caption IS NOT NULL);

DROP POLICY IF EXISTS "Moments post" ON public.pet_moments;
CREATE POLICY "Moments post" ON public.pet_moments FOR INSERT
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND (path IS NULL OR starts_with(path, pet_id::text || '/' || auth.uid()::text || '/'))
    -- a collection of the same pet only
    AND (collection_id IS NULL OR EXISTS (
      SELECT 1 FROM public.pet_collections c WHERE c.id = pet_moments.collection_id AND c.pet_id = pet_moments.pet_id
    ))
  );

-- ---------- Editing notes (migrations/014_note_editing.sql) ----------
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS more_paths TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS location TEXT CHECK (char_length(location) <= 80);
ALTER TABLE public.pet_moments DROP CONSTRAINT IF EXISTS pet_moments_photos;
ALTER TABLE public.pet_moments ADD CONSTRAINT pet_moments_photos CHECK (cardinality(more_paths) <= 3 AND (cardinality(more_paths) = 0 OR path IS NOT NULL));

DROP POLICY IF EXISTS "Moments post" ON public.pet_moments;
CREATE POLICY "Moments post" ON public.pet_moments FOR INSERT
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND (path IS NULL OR starts_with(path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND NOT EXISTS (SELECT 1 FROM unnest(more_paths) AS extra(file) WHERE extra.file IS NULL OR NOT starts_with(extra.file, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (collection_id IS NULL OR EXISTS (
      SELECT 1 FROM public.pet_collections c WHERE c.id = pet_moments.collection_id AND c.pet_id = pet_moments.pet_id
    ))
  );

DROP POLICY IF EXISTS "Moments edit" ON public.pet_moments;
CREATE POLICY "Moments edit" ON public.pet_moments FOR UPDATE
  USING (posted_by = auth.uid() AND public.has_pet_access(pet_id))
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND (path IS NULL OR starts_with(path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND NOT EXISTS (SELECT 1 FROM unnest(more_paths) AS extra(file) WHERE extra.file IS NULL OR NOT starts_with(extra.file, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (collection_id IS NULL OR EXISTS (
      SELECT 1 FROM public.pet_collections c WHERE c.id = pet_moments.collection_id AND c.pet_id = pet_moments.pet_id
    ))
  );

-- The pet, the writer and the time of a note never change.
REVOKE UPDATE ON public.pet_moments FROM anon, authenticated;
GRANT UPDATE (title, caption, path, more_paths, location, collection_id) ON public.pet_moments TO authenticated;

-- ---------- Adding to a note (migrations/015_note_entries.sql) ----------
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES public.pet_moments(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS pet_moments_parent ON public.pet_moments (parent_id);

-- A policy on pet_moments cannot read pet_moments directly (it would loop), so it asks this.
CREATE OR REPLACE FUNCTION public.is_my_note(note UUID, pet UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.pet_moments m WHERE m.id = note AND m.pet_id = pet AND m.posted_by = auth.uid() AND m.parent_id IS NULL)
$$;

DROP POLICY IF EXISTS "Moments post" ON public.pet_moments;
CREATE POLICY "Moments post" ON public.pet_moments FOR INSERT
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND (parent_id IS NULL OR public.is_my_note(parent_id, pet_id))
    AND (path IS NULL OR starts_with(path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND NOT EXISTS (SELECT 1 FROM unnest(more_paths) AS extra(file) WHERE extra.file IS NULL OR NOT starts_with(extra.file, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (collection_id IS NULL OR EXISTS (
      SELECT 1 FROM public.pet_collections c WHERE c.id = pet_moments.collection_id AND c.pet_id = pet_moments.pet_id
    ))
  );

-- ---------- Voice, music and links (migrations/016_note_attachments.sql) ----------
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS audio_path TEXT;
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS audio_seconds INT CHECK (audio_seconds BETWEEN 0 AND 3600);
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS link TEXT CHECK (char_length(link) <= 500 AND link ~* '^https?://');
-- {title, artist, url, art, preview}
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS song JSONB CHECK (jsonb_typeof(song) = 'object' AND octet_length(song::text) <= 2000);

ALTER TABLE public.pet_moments DROP CONSTRAINT IF EXISTS pet_moments_not_empty;
ALTER TABLE public.pet_moments ADD CONSTRAINT pet_moments_not_empty
  CHECK (path IS NOT NULL OR title IS NOT NULL OR caption IS NOT NULL OR audio_path IS NOT NULL OR link IS NOT NULL OR song IS NOT NULL);

DROP POLICY IF EXISTS "Moments post" ON public.pet_moments;
CREATE POLICY "Moments post" ON public.pet_moments FOR INSERT
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND (parent_id IS NULL OR public.is_my_note(parent_id, pet_id))
    AND (path IS NULL OR starts_with(path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (audio_path IS NULL OR starts_with(audio_path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND NOT EXISTS (SELECT 1 FROM unnest(more_paths) AS extra(file) WHERE extra.file IS NULL OR NOT starts_with(extra.file, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (collection_id IS NULL OR EXISTS (
      SELECT 1 FROM public.pet_collections c WHERE c.id = pet_moments.collection_id AND c.pet_id = pet_moments.pet_id
    ))
  );

DROP POLICY IF EXISTS "Moments edit" ON public.pet_moments;
CREATE POLICY "Moments edit" ON public.pet_moments FOR UPDATE
  USING (posted_by = auth.uid() AND public.has_pet_access(pet_id))
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND (path IS NULL OR starts_with(path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (audio_path IS NULL OR starts_with(audio_path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND NOT EXISTS (SELECT 1 FROM unnest(more_paths) AS extra(file) WHERE extra.file IS NULL OR NOT starts_with(extra.file, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (collection_id IS NULL OR EXISTS (
      SELECT 1 FROM public.pet_collections c WHERE c.id = pet_moments.collection_id AND c.pet_id = pet_moments.pet_id
    ))
  );

GRANT UPDATE (audio_path, audio_seconds, link, song, created_at) ON public.pet_moments TO authenticated;
