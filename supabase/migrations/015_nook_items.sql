-- 015: four more places in a pet's room (lamp, table, basket, wall) and eleven more shop items.
-- The free items every room starts with are not here: they live in the app (STARTERS in mobile/src/features/room/logic.ts).
-- Needs 006. Existing items, prices and purchases are not changed. Safe to re-run.
ALTER TABLE public.shop_items DROP CONSTRAINT IF EXISTS shop_items_slot_check;
ALTER TABLE public.shop_items ADD CONSTRAINT shop_items_slot_check
  CHECK (slot IN ('cushion', 'rug', 'plant', 'lamp', 'table', 'basket', 'wall'));
ALTER TABLE public.pet_room_items DROP CONSTRAINT IF EXISTS pet_room_items_slot_check;
ALTER TABLE public.pet_room_items ADD CONSTRAINT pet_room_items_slot_check
  CHECK (slot IN ('cushion', 'rug', 'plant', 'lamp', 'table', 'basket', 'wall'));

INSERT INTO public.shop_items (id, name, slot, price, sort) VALUES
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

-- Refresh the API's schema cache
NOTIFY pgrst, 'reload schema';
