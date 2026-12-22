-- 001_care_tracking.sql
-- Non-destructive extension of schema.sql. Safe to run once on top of it.
-- Adds: amounts + walk/meal/sleep/health categories on care_logs, per-pet daily goals,
-- and an append-only coin ledger that is written only by a trigger (clients cannot mint coins).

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

-- ==========================================
-- 3. coin_ledger: append-only, trigger-written
-- ==========================================
CREATE TABLE IF NOT EXISTS public.coin_ledger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pet_id UUID REFERENCES public.pets(id) ON DELETE SET NULL,
  care_log_id UUID REFERENCES public.care_logs(id) ON DELETE SET NULL,
  delta INT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_coin_ledger_user ON public.coin_ledger(user_id, created_at DESC);
ALTER TABLE public.coin_ledger ENABLE ROW LEVEL SECURITY;

-- Read-only for users. No INSERT/UPDATE/DELETE policies => only the trigger (SECURITY DEFINER) can write.
DROP POLICY IF EXISTS "Own ledger read" ON public.coin_ledger;
CREATE POLICY "Own ledger read" ON public.coin_ledger FOR SELECT USING (auth.uid() = user_id);

-- Award 10 coins per logged entry, capped at 50 coins per user per UTC day.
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

  SELECT COALESCE(SUM(delta), 0) INTO earned_today
  FROM public.coin_ledger
  WHERE user_id = NEW.logged_by
    AND delta > 0
    AND created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';

  IF earned_today + award <= daily_cap THEN
    INSERT INTO public.coin_ledger (user_id, pet_id, care_log_id, delta, reason)
    VALUES (NEW.logged_by, NEW.pet_id, NEW.id, award, 'care_log');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_care_log_created ON public.care_logs;
CREATE TRIGGER on_care_log_created
  AFTER INSERT ON public.care_logs
  FOR EACH ROW EXECUTE PROCEDURE public.award_coins_for_log();

-- Balance helper for the current user
CREATE OR REPLACE FUNCTION public.my_coin_balance()
RETURNS INT AS $$
  SELECT COALESCE(SUM(delta), 0)::INT FROM public.coin_ledger WHERE user_id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;
