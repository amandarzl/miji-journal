-- 016: voice, music and link on notes, and a time the writer can change. Run in the Supabase SQL editor, after 015. Safe to re-run.

ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS audio_path TEXT;
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS audio_seconds INT CHECK (audio_seconds BETWEEN 0 AND 3600);
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS link TEXT CHECK (char_length(link) <= 500 AND link ~* '^https?://');
-- {title, artist, url, art, preview}
ALTER TABLE public.pet_moments ADD COLUMN IF NOT EXISTS song JSONB CHECK (jsonb_typeof(song) = 'object' AND octet_length(song::text) <= 2000);

ALTER TABLE public.pet_moments DROP CONSTRAINT IF EXISTS pet_moments_not_empty;
ALTER TABLE public.pet_moments ADD CONSTRAINT pet_moments_not_empty
  CHECK (path IS NOT NULL OR title IS NOT NULL OR caption IS NOT NULL OR audio_path IS NOT NULL OR link IS NOT NULL OR song IS NOT NULL);

DROP POLICY IF EXISTS "Moments post" ON public.pet_moments;
CREATE POLICY "Moments post" ON public.pet_moments FOR INSERT
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND (parent_id IS NULL OR public.is_my_note(parent_id, pet_id))
    AND (path IS NULL OR starts_with(path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (audio_path IS NULL OR starts_with(audio_path, pet_id::text || '/' || auth.uid()::text || '/'))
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
    AND (audio_path IS NULL OR starts_with(audio_path, pet_id::text || '/' || auth.uid()::text || '/'))
    AND NOT EXISTS (SELECT 1 FROM unnest(more_paths) AS extra(file) WHERE extra.file IS NULL OR NOT starts_with(extra.file, pet_id::text || '/' || auth.uid()::text || '/'))
    AND (collection_id IS NULL OR EXISTS (
      SELECT 1 FROM public.pet_collections c WHERE c.id = pet_moments.collection_id AND c.pet_id = pet_moments.pet_id
    ))
  );

GRANT UPDATE (audio_path, audio_seconds, link, song, created_at) ON public.pet_moments TO authenticated;

NOTIFY pgrst, 'reload schema';
