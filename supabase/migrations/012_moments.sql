-- 012: the photo Journal. Run this in the Supabase SQL editor. Safe to re-run.
--   * pet_moments: one row per posted photo. Everyone with access to the pet can read and post;
--     the person who posted it, or the pet's owner, can delete it.
--   * Storage bucket "pet-moments" (private): <pet id>/<user id>/<file>.jpg, with the same rules.

CREATE TABLE IF NOT EXISTS public.pet_moments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  posted_by UUID DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  path TEXT NOT NULL,
  caption TEXT CHECK (char_length(caption) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pet_moments_pet_time ON public.pet_moments (pet_id, created_at DESC);
ALTER TABLE public.pet_moments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Moments read" ON public.pet_moments;
CREATE POLICY "Moments read" ON public.pet_moments FOR SELECT
  USING (public.has_pet_access(pet_id));

DROP POLICY IF EXISTS "Moments post" ON public.pet_moments;
CREATE POLICY "Moments post" ON public.pet_moments FOR INSERT
  WITH CHECK (
    posted_by = auth.uid()
    AND public.has_pet_access(pet_id)
    AND starts_with(path, pet_id::text || '/' || auth.uid()::text || '/')
  );

DROP POLICY IF EXISTS "Moments delete" ON public.pet_moments;
CREATE POLICY "Moments delete" ON public.pet_moments FOR DELETE
  USING (
    (posted_by = auth.uid() AND public.has_pet_access(pet_id))
    OR EXISTS (SELECT 1 FROM public.pets p WHERE p.id = pet_moments.pet_id AND p.owner_id = auth.uid())
  );

-- ---------- Storage ----------
INSERT INTO storage.buckets (id, name, public) VALUES ('pet-moments', 'pet-moments', false)
ON CONFLICT (id) DO UPDATE SET public = false;

-- The pet a file belongs to, from its first folder. NULL (no access) for anything that is not a pet id.
CREATE OR REPLACE FUNCTION public.moment_pet(object_name TEXT)
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT id FROM public.pets WHERE id::text = split_part(object_name, '/', 1) $$;

DROP POLICY IF EXISTS "Moment photos: read" ON storage.objects;
CREATE POLICY "Moment photos: read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'pet-moments' AND public.has_pet_access(public.moment_pet(name)));

DROP POLICY IF EXISTS "Moment photos: upload" ON storage.objects;
CREATE POLICY "Moment photos: upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'pet-moments'
    AND public.has_pet_access(public.moment_pet(name))
    AND split_part(name, '/', 2) = auth.uid()::text
  );

DROP POLICY IF EXISTS "Moment photos: delete" ON storage.objects;
CREATE POLICY "Moment photos: delete" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'pet-moments'
    AND public.has_pet_access(public.moment_pet(name))
    AND (
      split_part(name, '/', 2) = auth.uid()::text
      -- objects.name, because pets has a "name" column too
      OR EXISTS (SELECT 1 FROM public.pets p WHERE p.id = public.moment_pet(objects.name) AND p.owner_id = auth.uid())
    )
  );

NOTIFY pgrst, 'reload schema';
