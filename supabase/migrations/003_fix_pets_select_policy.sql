-- 003_fix_pets_select_policy.sql
-- Problem: INSERT ... RETURNING on public.pets failed with
--   "new row violates row-level security policy for table pets"
-- because the SELECT policy called has_pet_access(id), whose inner query cannot see the row
-- being inserted by the same statement. Checking owner_id directly on the new row fixes it;
-- has_pet_access still covers shared (pet_members) access.

DROP POLICY IF EXISTS "Pet access policy" ON public.pets;
CREATE POLICY "Pet access policy" ON public.pets FOR SELECT
  USING (owner_id = auth.uid() OR public.has_pet_access(id));
