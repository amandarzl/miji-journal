-- 001_care_tracking.sql
-- Non-destructive extension of schema.sql. Safe to run once on top of it.
-- Adds: amounts + walk/meal/sleep/health categories on care_logs, per-pet daily goals,

-- ==========================================
-- 1. care_logs: amounts and the categories used by the app
-- ==========================================
ALTER TABLE public.care_logs DROP CONSTRAINT IF EXISTS care_logs_category_check;
ALTER TABLE public.care_logs
  ADD CONSTRAINT care_logs_category_check CHECK (category IN (
    'walk', 'meal', 'sleep', 'health', 'weight',
    'feeding', 'medication', 'symptom', 'grooming'
  ));

-- amount: minutes for walk/sleep, count for meal, kg for weight, NULL otherwise
ALTER TABLE public.care_logs ADD COLUMN IF NOT EXISTS amount NUMERIC(8, 2);
ALTER TABLE public.care_logs DROP CONSTRAINT IF EXISTS care_logs_amount_check;
ALTER TABLE public.care_logs
  ADD CONSTRAINT care_logs_amount_check CHECK (amount IS NULL OR amount >= 0);

-- logged_by always comes from the session, never from the client
ALTER TABLE public.care_logs ALTER COLUMN logged_by SET DEFAULT auth.uid();

DROP POLICY IF EXISTS "Care log insert" ON public.care_logs;
CREATE POLICY "Care log insert" ON public.care_logs FOR INSERT
  WITH CHECK (public.has_pet_access(pet_id) AND logged_by = auth.uid());

DROP POLICY IF EXISTS "Care log delete" ON public.care_logs;
CREATE POLICY "Care log delete" ON public.care_logs FOR DELETE
  USING (auth.uid() = logged_by OR EXISTS (SELECT 1 FROM public.pets WHERE id = pet_id AND owner_id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_care_logs_pet_logged_at ON public.care_logs(pet_id, logged_at DESC);

-- ==========================================
-- 2. pet_goals: one row per pet
-- ==========================================
CREATE TABLE IF NOT EXISTS public.pet_goals (
  pet_id UUID PRIMARY KEY REFERENCES public.pets(id) ON DELETE CASCADE,
  activity_minutes INT NOT NULL DEFAULT 30 CHECK (activity_minutes BETWEEN 0 AND 1440),
  meals INT NOT NULL DEFAULT 2 CHECK (meals BETWEEN 0 AND 99),
  sleep_minutes INT NOT NULL DEFAULT 600 CHECK (sleep_minutes BETWEEN 0 AND 1440),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.pet_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Goals read" ON public.pet_goals;
DROP POLICY IF EXISTS "Goals insert" ON public.pet_goals;
DROP POLICY IF EXISTS "Goals update" ON public.pet_goals;
CREATE POLICY "Goals read" ON public.pet_goals FOR SELECT USING (public.has_pet_access(pet_id));
CREATE POLICY "Goals insert" ON public.pet_goals FOR INSERT WITH CHECK (public.has_pet_access(pet_id));
CREATE POLICY "Goals update" ON public.pet_goals FOR UPDATE USING (public.has_pet_access(pet_id));
