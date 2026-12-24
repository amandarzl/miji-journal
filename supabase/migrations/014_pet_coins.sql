-- 014: coins and decor belong to each pet instead of the user.
-- A pet earns from its own care entries (whoever logs them), spends only its own coins and owns its own decor.
-- Both are deleted with the pet. Safe to re-run: existing coins and decor are moved once, when pet_owned_items is created.
-- owned_items (the old per-user list) is kept as it was, but no longer used.

-- ==========================================
-- 1. Decor per pet, and moving what exists today
-- ==========================================
DO $$
DECLARE
  u RECORD;
  entry RECORD;
  src RECORD;
  home UUID;
  left_to_pay INT;
  part INT;
BEGIN
  IF to_regclass('public.pet_owned_items') IS NOT NULL THEN
    RETURN; -- already moved
  END IF;

  CREATE TABLE public.pet_owned_items (
    pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (pet_id, item_id)
  );

  -- Every pet keeps the decor that is in its room now.
  INSERT INTO public.pet_owned_items (pet_id, item_id)
  SELECT pet_id, item_id FROM public.pet_room_items;

  FOR u IN
    SELECT user_id AS id FROM public.coin_ledger WHERE pet_id IS NULL
    UNION
    SELECT user_id FROM public.owned_items
  LOOP
    -- "home" takes whatever cannot be traced to a pet: the user's oldest own pet, else the oldest one shared with them.
    SELECT p.id INTO home
    FROM public.pets p
    WHERE p.owner_id = u.id
       OR EXISTS (SELECT 1 FROM public.pet_members m WHERE m.pet_id = p.id AND m.user_id = u.id)
    ORDER BY (p.owner_id = u.id) DESC, p.created_at, p.id
    LIMIT 1;
    CONTINUE WHEN home IS NULL; -- no pet to give anything to: leave the old rows alone

    -- Decor that is in none of the user's rooms.
    INSERT INTO public.pet_owned_items (pet_id, item_id, created_at)
    SELECT home, o.item_id, o.created_at
    FROM public.owned_items o
    WHERE o.user_id = u.id
      AND NOT EXISTS (
        SELECT 1 FROM public.pet_room_items r JOIN public.pets p ON p.id = r.pet_id
        WHERE r.item_id = o.item_id
          AND (p.owner_id = u.id
               OR EXISTS (SELECT 1 FROM public.pet_members m WHERE m.pet_id = p.id AND m.user_id = u.id))
      )
    ON CONFLICT DO NOTHING;

    -- Coins earned with a pet that has been deleted since.
    UPDATE public.coin_ledger SET pet_id = home WHERE user_id = u.id AND pet_id IS NULL AND delta > 0;

    -- Old purchases name no pet. Charge the pet that has the item first, then the user's other pets, and never more
    -- than the user earned with each one. So no pet starts below zero and the total stays the same.
    FOR entry IN
      SELECT * FROM public.coin_ledger WHERE user_id = u.id AND pet_id IS NULL AND delta < 0 ORDER BY created_at, id
    LOOP
      left_to_pay := -entry.delta;
      FOR src IN
        SELECT l.pet_id, SUM(l.delta)::INT AS coins
        FROM public.coin_ledger l
        WHERE l.user_id = u.id AND l.pet_id IS NOT NULL
        GROUP BY l.pet_id
        HAVING SUM(l.delta) > 0
        ORDER BY EXISTS (
          SELECT 1 FROM public.pet_owned_items o
          WHERE o.pet_id = l.pet_id AND 'purchase:' || o.item_id = entry.reason
        ) DESC, SUM(l.delta) DESC, l.pet_id
      LOOP
        EXIT WHEN left_to_pay = 0;
        part := LEAST(left_to_pay, src.coins);
        INSERT INTO public.coin_ledger (user_id, pet_id, delta, reason, created_at)
        VALUES (u.id, src.pet_id, -part, entry.reason, entry.created_at);
        left_to_pay := left_to_pay - part;
      END LOOP;
      -- The rows above replace this one.
      IF left_to_pay = 0 THEN
        DELETE FROM public.coin_ledger WHERE id = entry.id;
      ELSE
        UPDATE public.coin_ledger SET delta = -left_to_pay WHERE id = entry.id;
      END IF;
    END LOOP;
  END LOOP;
END
$$;

ALTER TABLE public.pet_owned_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Pet items read" ON public.pet_owned_items;
CREATE POLICY "Pet items read" ON public.pet_owned_items FOR SELECT USING (public.has_pet_access(pet_id));
-- No INSERT/UPDATE/DELETE policies: writes happen only inside the SECURITY DEFINER functions.

-- ==========================================
-- 2. Coins go with the pet, and stay with it when a caretaker deletes their account
-- ==========================================
ALTER TABLE public.coin_ledger DROP CONSTRAINT IF EXISTS coin_ledger_pet_id_fkey;
ALTER TABLE public.coin_ledger ADD CONSTRAINT coin_ledger_pet_id_fkey
  FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE CASCADE;
ALTER TABLE public.coin_ledger ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.coin_ledger DROP CONSTRAINT IF EXISTS coin_ledger_user_id_fkey;
ALTER TABLE public.coin_ledger ADD CONSTRAINT coin_ledger_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_coin_ledger_pet ON public.coin_ledger(pet_id, created_at DESC);

-- ==========================================
-- 3. Functions
-- ==========================================
-- Award 10 coins per logged entry, capped at 50 coins per pet per UTC day.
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

-- A pet's balance (0 for a pet the caller has no access to).
CREATE OR REPLACE FUNCTION public.pet_coin_balance(p_pet_id UUID)
RETURNS INT AS $$
  SELECT COALESCE(SUM(delta), 0)::INT FROM public.coin_ledger
  WHERE pet_id = p_pet_id AND public.has_pet_access(p_pet_id);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Buy an item for a pet with that pet's coins. Returns the new balance. Raises readable errors the app shows as-is.
DROP FUNCTION IF EXISTS public.buy_item(TEXT); -- the old version, which spent the user's coins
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

-- Only signed-in users may call the RPCs.
REVOKE ALL ON FUNCTION public.pet_coin_balance(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buy_item(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.equip_item(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pet_coin_balance(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buy_item(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.equip_item(UUID, TEXT) TO authenticated;

-- Refresh the API's schema cache so the app sees the new table and functions immediately
NOTIFY pgrst, 'reload schema';
