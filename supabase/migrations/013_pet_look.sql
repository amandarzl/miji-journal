-- 013: how a pet looks in its room: a shape and two colours, chosen by the owner. NULL = not chosen yet (the app shows a default).
-- The values are names from the app (mobile/src/features/room/look.ts), so new shapes and colours need no migration.
-- Safe to re-run.
ALTER TABLE public.pets ADD COLUMN IF NOT EXISTS look_shape TEXT;
ALTER TABLE public.pets ADD COLUMN IF NOT EXISTS look_color TEXT;
ALTER TABLE public.pets ADD COLUMN IF NOT EXISTS look_markings TEXT;
ALTER TABLE public.pets DROP CONSTRAINT IF EXISTS pets_look_check;
ALTER TABLE public.pets ADD CONSTRAINT pets_look_check CHECK (
  (look_shape IS NULL OR char_length(look_shape) <= 40)
  AND (look_color IS NULL OR char_length(look_color) <= 40)
  AND (look_markings IS NULL OR char_length(look_markings) <= 40)
);

-- Refresh the API's schema cache so the app sees the new columns immediately
NOTIFY pgrst, 'reload schema';
