-- 013: the Journal holds notes. Run this in the Supabase SQL editor, after 012. Safe to re-run.
--   * A note has a title, words and a photo; at least one of them. (caption is the note's words.)
--   * pet_collections: named folders for a pet's notes. Everyone with access to the pet can add, use and delete them.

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

NOTIFY pgrst, 'reload schema';
