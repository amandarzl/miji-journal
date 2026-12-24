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
DROP FUNCTION IF EXISTS public.award_coins_for_log();
DROP FUNCTION IF EXISTS public.my_coin_balance();
DROP FUNCTION IF EXISTS public.pet_coin_balance(UUID);
DROP FUNCTION IF EXISTS public.buy_item(TEXT);
DROP FUNCTION IF EXISTS public.buy_item(UUID, TEXT);
DROP FUNCTION IF EXISTS public.equip_item(UUID, TEXT);
DROP FUNCTION IF EXISTS public.unequip_item(UUID, TEXT);

DROP TABLE IF EXISTS public.pet_room_items CASCADE;
DROP TABLE IF EXISTS public.pet_owned_items CASCADE;
DROP TABLE IF EXISTS public.owned_items CASCADE;
DROP TABLE IF EXISTS public.shop_items CASCADE;
DROP TABLE IF EXISTS public.coin_ledger CASCADE;
DROP TABLE IF EXISTS public.pet_goals CASCADE;
DROP TABLE IF EXISTS public.appointments CASCADE;
DROP TABLE IF EXISTS public.crm_contacts CASCADE;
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
  look_shape TEXT, -- how the pet looks in its room (names from the app); NULL = default
  look_color TEXT,
  look_markings TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT pets_look_check CHECK (
    (look_shape IS NULL OR char_length(look_shape) <= 40)
    AND (look_color IS NULL OR char_length(look_color) <= 40)
    AND (look_markings IS NULL OR char_length(look_markings) <= 40)
  )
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
-- 5. CRM CONTACTS (Vets, Groomers, Sitters)
-- ==========================================
CREATE TABLE public.crm_contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_name TEXT NOT NULL,
  business_name TEXT,
  service_type TEXT CHECK (service_type IN ('veterinarian', 'groomer', 'sitter', 'trainer', 'other')),
  phone TEXT,
  email TEXT,
  address TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 6. APPOINTMENTS (Synced with Google Calendar)
--    reminder_minutes: minutes before start to notify; NULL = no reminder
--    place_*: optional pet store / vet picked on the map
-- ==========================================
CREATE TABLE public.appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  crm_contact_id UUID REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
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
-- 7. PET GOALS (daily targets, one row per pet)
-- ==========================================
CREATE TABLE public.pet_goals (
  pet_id UUID PRIMARY KEY REFERENCES public.pets(id) ON DELETE CASCADE,
  activity_minutes INT NOT NULL DEFAULT 30 CHECK (activity_minutes BETWEEN 0 AND 1440),
  meals INT NOT NULL DEFAULT 2 CHECK (meals BETWEEN 0 AND 99),
  sleep_minutes INT NOT NULL DEFAULT 600 CHECK (sleep_minutes BETWEEN 0 AND 1440),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 8. COIN LEDGER (append-only, written only by the trigger below)
-- ==========================================
CREATE TABLE public.coin_ledger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL, -- who logged or bought; the coins are the pet's
  pet_id UUID REFERENCES public.pets(id) ON DELETE CASCADE,
  care_log_id UUID REFERENCES public.care_logs(id) ON DELETE SET NULL,
  delta INT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 9. PERFORMANCE INDEXES
-- ==========================================
CREATE INDEX idx_pets_owner_id ON public.pets(owner_id);
CREATE INDEX idx_pet_members_user_id ON public.pet_members(user_id);
CREATE INDEX idx_coin_ledger_pet ON public.coin_ledger(pet_id, created_at DESC);
CREATE INDEX idx_care_logs_pet_id ON public.care_logs(pet_id);
CREATE INDEX idx_care_logs_pet_logged_at ON public.care_logs(pet_id, logged_at DESC);
CREATE INDEX idx_crm_contacts_owner_id ON public.crm_contacts(owner_id);
CREATE INDEX idx_appointments_pet_id ON public.appointments(pet_id);
CREATE INDEX idx_coin_ledger_user ON public.coin_ledger(user_id, created_at DESC);

-- ==========================================
-- 10. ROW-LEVEL SECURITY (RLS) & HELPERS
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_ledger ENABLE ROW LEVEL SECURITY;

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

-- CRM CONTACTS POLICIES
CREATE POLICY "CRM contacts access" ON public.crm_contacts FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- APPOINTMENTS POLICIES
CREATE POLICY "Appointments access" ON public.appointments FOR SELECT USING (public.has_pet_access(pet_id));
CREATE POLICY "Appointments insert" ON public.appointments FOR INSERT WITH CHECK (public.has_pet_access(pet_id));
CREATE POLICY "Appointments update" ON public.appointments FOR UPDATE USING (public.has_pet_access(pet_id));
CREATE POLICY "Appointments delete" ON public.appointments FOR DELETE USING (EXISTS (SELECT 1 FROM public.pets WHERE id = pet_id AND owner_id = auth.uid()));

-- New appointments cannot start in the past (migration 008).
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

-- COIN LEDGER POLICIES: read-only for users. No INSERT/UPDATE/DELETE policy => only the SECURITY DEFINER trigger writes.
CREATE POLICY "Own ledger read" ON public.coin_ledger FOR SELECT USING (auth.uid() = user_id);

-- ==========================================
-- 11. COINS: award 10 per logged entry, capped at 50 per pet per UTC day
-- ==========================================
CREATE OR REPLACE FUNCTION public.award_coins_for_log()
RETURNS TRIGGER AS $$
DECLARE
  award CONSTANT INT := 10;
  daily_cap CONSTANT INT := 50;
  earned_today INT;
BEGIN
  IF NEW.logged_by IS NULL THEN
    RETURN NEW;
  END IF;

  -- One at a time per pet, so entries saved together cannot pass the cap.
  PERFORM pg_advisory_xact_lock(hashtext(NEW.pet_id::text));

  SELECT COALESCE(SUM(delta), 0) INTO earned_today
  FROM public.coin_ledger
  WHERE pet_id = NEW.pet_id
    AND delta > 0
    AND created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';

  IF earned_today + award <= daily_cap THEN
    INSERT INTO public.coin_ledger (user_id, pet_id, care_log_id, delta, reason)
    VALUES (NEW.logged_by, NEW.pet_id, NEW.id, award, 'care_log');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_care_log_created
  AFTER INSERT ON public.care_logs
  FOR EACH ROW EXECUTE PROCEDURE public.award_coins_for_log();

-- A pet's balance (0 for a pet the caller has no access to).
CREATE OR REPLACE FUNCTION public.pet_coin_balance(p_pet_id UUID)
RETURNS INT AS $$
  SELECT COALESCE(SUM(delta), 0)::INT FROM public.coin_ledger
  WHERE pet_id = p_pet_id AND public.has_pet_access(p_pet_id);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- ==========================================
-- 11b. PET ROOM + SHOP (migrations/006_pet_room.sql with 014_pet_coins.sql)
-- ==========================================
-- ==========================================
-- 1. Tables
-- ==========================================
CREATE TABLE IF NOT EXISTS public.shop_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('cushion', 'rug', 'plant', 'lamp', 'table', 'basket', 'wall')),
  price INT NOT NULL CHECK (price >= 0),
  sort INT NOT NULL DEFAULT 0,
  image_key TEXT -- reserved for the user's own drawings; NULL = placeholder art
);

-- Decor belongs to the pet it was bought for.
CREATE TABLE IF NOT EXISTS public.pet_owned_items (
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (pet_id, item_id)
);

-- One item per slot per pet.
CREATE TABLE IF NOT EXISTS public.pet_room_items (
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('cushion', 'rug', 'plant', 'lamp', 'table', 'basket', 'wall')),
  item_id TEXT NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
  PRIMARY KEY (pet_id, slot)
);

-- ==========================================
-- 2. RLS: read-only from the client
-- ==========================================
ALTER TABLE public.shop_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_owned_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_room_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Catalog readable" ON public.shop_items;
CREATE POLICY "Catalog readable" ON public.shop_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Pet items read" ON public.pet_owned_items;
CREATE POLICY "Pet items read" ON public.pet_owned_items FOR SELECT USING (public.has_pet_access(pet_id));

DROP POLICY IF EXISTS "Room read" ON public.pet_room_items;
CREATE POLICY "Room read" ON public.pet_room_items FOR SELECT USING (public.has_pet_access(pet_id));
-- No INSERT/UPDATE/DELETE policies on any of these: writes happen only inside the SECURITY DEFINER functions.

-- ==========================================
-- 3. RPCs
-- ==========================================
-- Buy an item for a pet with that pet's coins. Returns the new balance. Raises readable errors the app shows as-is.
CREATE OR REPLACE FUNCTION public.buy_item(p_pet_id UUID, p_item_id TEXT)
RETURNS INT AS $$
DECLARE
  uid UUID := auth.uid();
  item public.shop_items%ROWTYPE;
  balance INT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in.'; END IF;
  IF NOT public.has_pet_access(p_pet_id) THEN RAISE EXCEPTION 'No access to this pet.'; END IF;
  SELECT * INTO item FROM public.shop_items WHERE id = p_item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'That item does not exist.'; END IF;

  -- Serialize this pet's purchases so two taps (or two people) cannot both pass the balance check.
  PERFORM pg_advisory_xact_lock(hashtext(p_pet_id::text));

  IF EXISTS (SELECT 1 FROM public.pet_owned_items WHERE pet_id = p_pet_id AND item_id = p_item_id) THEN
    RAISE EXCEPTION 'This pet already has this item.';
  END IF;

  SELECT COALESCE(SUM(delta), 0) INTO balance FROM public.coin_ledger WHERE pet_id = p_pet_id;
  IF balance < item.price THEN
    RAISE EXCEPTION 'Not enough coins yet. Log care to earn more.';
  END IF;

  INSERT INTO public.coin_ledger (user_id, pet_id, delta, reason) VALUES (uid, p_pet_id, -item.price, 'purchase:' || item.id);
  INSERT INTO public.pet_owned_items (pet_id, item_id) VALUES (p_pet_id, item.id);
  RETURN balance - item.price;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Put an item the pet owns in its room (replaces whatever is in that slot).
CREATE OR REPLACE FUNCTION public.equip_item(p_pet_id UUID, p_item_id TEXT)
RETURNS VOID AS $$
DECLARE
  item_slot TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in.'; END IF;
  IF NOT public.has_pet_access(p_pet_id) THEN RAISE EXCEPTION 'No access to this pet.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pet_owned_items WHERE pet_id = p_pet_id AND item_id = p_item_id) THEN
    RAISE EXCEPTION 'This pet does not have this item yet.';
  END IF;
  SELECT slot INTO item_slot FROM public.shop_items WHERE id = p_item_id;
  INSERT INTO public.pet_room_items (pet_id, slot, item_id) VALUES (p_pet_id, item_slot, p_item_id)
  ON CONFLICT (pet_id, slot) DO UPDATE SET item_id = EXCLUDED.item_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Take whatever is in a slot out of a pet's room (the item stays owned).
CREATE OR REPLACE FUNCTION public.unequip_item(p_pet_id UUID, p_slot TEXT)
RETURNS VOID AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in.'; END IF;
  IF NOT public.has_pet_access(p_pet_id) THEN RAISE EXCEPTION 'No access to this pet.'; END IF;
  DELETE FROM public.pet_room_items WHERE pet_id = p_pet_id AND slot = p_slot;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Only signed-in users may call the RPCs.
REVOKE ALL ON FUNCTION public.pet_coin_balance(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buy_item(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.equip_item(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unequip_item(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pet_coin_balance(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buy_item(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.equip_item(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unequip_item(UUID, TEXT) TO authenticated;

-- ==========================================
-- 4. Seed: the shop items
-- ==========================================
INSERT INTO public.shop_items (id, name, slot, price, sort) VALUES
  ('sage-cushion',  'Sage cushion',   'cushion', 120, 1),
  ('sunny-cushion', 'Sunny cushion',  'cushion', 180, 2),
  ('cloudy-rug',    'Cloudy rug',     'rug',     240, 3),
  ('monstera',      'Monstera plant', 'plant',   320, 4),
  ('rose-armchair', 'Rose armchair', 'cushion', 300, 5),
  ('daisy-rug',     'Daisy rug',     'rug',     160, 6),
  ('little-cactus', 'Little cactus', 'plant',   100, 7),
  ('paper-lantern', 'Paper lantern', 'lamp',    160, 8),
  ('mushroom-lamp', 'Mushroom lamp', 'lamp',    220, 9),
  ('book-stack',    'Book stack',    'table',   140, 10),
  ('drawer-table',  'Drawer table',  'table',   200, 11),
  ('toy-basket',    'Toy basket',    'basket',  120, 12),
  ('picnic-bag',    'Picnic bag',    'basket',  180, 13),
  ('wall-note',     'Wall note',     'wall',    60,  14),
  ('moon-print',    'Moon print',    'wall',    140, 15)
ON CONFLICT (id) DO NOTHING;

-- ==========================================
-- 12. STORAGE POLICIES (bucket 'pet-assets' must exist: Storage -> New bucket)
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
-- 13. BACKFILL: profile rows for accounts that predate the signup trigger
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
-- 14. SAFETY AND BASICS (migration 011)
-- ==========================================
-- 011: safety and basics.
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
-- Deleting the auth user cascades to the profile and from there to the user's pets, logs, appointments, coins and room.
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
