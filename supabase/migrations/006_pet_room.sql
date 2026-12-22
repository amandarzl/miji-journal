-- 006_pet_room.sql
-- Pet room + coin shop. Ownership and the room layout can only change through the RPCs below,
-- so coins cannot be minted or items granted from the client. Safe to run more than once.

-- ==========================================
-- 1. Tables
-- ==========================================
CREATE TABLE IF NOT EXISTS public.shop_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('cushion', 'rug', 'plant')),
  price INT NOT NULL CHECK (price >= 0),
  sort INT NOT NULL DEFAULT 0,
  image_key TEXT -- reserved for the user's own drawings; NULL = placeholder art
);

-- Coins and owned items belong to the user and are shared across their pets (as in the prototype).
CREATE TABLE IF NOT EXISTS public.owned_items (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, item_id)
);

-- One item per slot per pet.
CREATE TABLE IF NOT EXISTS public.pet_room_items (
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('cushion', 'rug', 'plant')),
  item_id TEXT NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
  PRIMARY KEY (pet_id, slot)
);

-- ==========================================
-- 2. RLS: read-only from the client
-- ==========================================
ALTER TABLE public.shop_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owned_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_room_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Catalog readable" ON public.shop_items;
CREATE POLICY "Catalog readable" ON public.shop_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Own items read" ON public.owned_items;
CREATE POLICY "Own items read" ON public.owned_items FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Room read" ON public.pet_room_items;
CREATE POLICY "Room read" ON public.pet_room_items FOR SELECT USING (public.has_pet_access(pet_id));
-- No INSERT/UPDATE/DELETE policies on any of these: writes happen only inside the SECURITY DEFINER functions.

-- ==========================================
-- 3. RPCs
-- ==========================================
-- Buy an item. Returns the new coin balance. Raises readable errors the app shows as-is.
CREATE OR REPLACE FUNCTION public.buy_item(p_item_id TEXT)
RETURNS INT AS $$
DECLARE
  uid UUID := auth.uid();
  item public.shop_items%ROWTYPE;
  balance INT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in.'; END IF;
  SELECT * INTO item FROM public.shop_items WHERE id = p_item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'That item does not exist.'; END IF;

  -- Serialize this user's purchases so two taps cannot both pass the balance check.
  PERFORM pg_advisory_xact_lock(hashtext(uid::text));

  IF EXISTS (SELECT 1 FROM public.owned_items WHERE user_id = uid AND item_id = p_item_id) THEN
    RAISE EXCEPTION 'You already own this item.';
  END IF;

  SELECT COALESCE(SUM(delta), 0) INTO balance FROM public.coin_ledger WHERE user_id = uid;
  IF balance < item.price THEN
    RAISE EXCEPTION 'Not enough coins yet. Log care to earn more.';
  END IF;

  INSERT INTO public.coin_ledger (user_id, delta, reason) VALUES (uid, -item.price, 'purchase:' || item.id);
  INSERT INTO public.owned_items (user_id, item_id) VALUES (uid, item.id);
  RETURN balance - item.price;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Put an owned item in a pet's room (replaces whatever is in that slot).
CREATE OR REPLACE FUNCTION public.equip_item(p_pet_id UUID, p_item_id TEXT)
RETURNS VOID AS $$
DECLARE
  uid UUID := auth.uid();
  item_slot TEXT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in.'; END IF;
  IF NOT public.has_pet_access(p_pet_id) THEN RAISE EXCEPTION 'No access to this pet.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.owned_items WHERE user_id = uid AND item_id = p_item_id) THEN
    RAISE EXCEPTION 'You do not own this item yet.';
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
REVOKE ALL ON FUNCTION public.buy_item(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.equip_item(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unequip_item(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buy_item(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.equip_item(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unequip_item(UUID, TEXT) TO authenticated;

-- ==========================================
-- 4. Seed: the prototype's four items
-- ==========================================
INSERT INTO public.shop_items (id, name, slot, price, sort) VALUES
  ('sage-cushion',  'Sage cushion',   'cushion', 120, 1),
  ('sunny-cushion', 'Sunny cushion',  'cushion', 180, 2),
  ('cloudy-rug',    'Cloudy rug',     'rug',     240, 3),
  ('monstera',      'Monstera plant', 'plant',   320, 4)
ON CONFLICT (id) DO NOTHING;
