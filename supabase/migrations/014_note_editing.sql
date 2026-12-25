-- 014: notes can be edited, hold up to 4 photos and a place name. Run this in the Supabase SQL editor, after 013. Safe to re-run.
--   * path is the first photo, more_paths the other three at most.
--   * Only the person who wrote a note can change it, and only its words, photos, place and collection.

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

NOTIFY pgrst, 'reload schema';
