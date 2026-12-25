-- 015: "add to note". Run this in the Supabase SQL editor, after 014. Safe to re-run.
--   * A row with parent_id is a later entry of that note, with its own time, words and photos.
--   * Only the note's writer can add to it. Deleting the note deletes its entries.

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

NOTIFY pgrst, 'reload schema';
