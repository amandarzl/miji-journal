-- 011: safety and basics.
--   * Storage: pet photos can only be written inside the user's own folder (pet-assets/<user id>/...). Reading stays public.
--   * delete_my_account(): the signed-in user deletes their own account; everything they own cascades away.
--   * share_pet / remove_pet_member / list_pet_members: let a pet's owner share it with another miji user by email.
-- Safe to re-run.

-- ---------- Storage: own folder only ----------
DROP POLICY IF EXISTS "Authenticated users can upload pet assets" ON storage.objects;
DROP POLICY IF EXISTS "Pet assets: upload to own folder" ON storage.objects;
DROP POLICY IF EXISTS "Pet assets: update own folder" ON storage.objects;
DROP POLICY IF EXISTS "Pet assets: delete own folder" ON storage.objects;

CREATE POLICY "Pet assets: upload to own folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'pet-assets' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Pet assets: update own folder"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'pet-assets' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'pet-assets' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Pet assets: delete own folder"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'pet-assets' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Delete my account ----------
-- Deleting the auth user cascades to the profile and from there to the user's pets, logs, appointments, coins and room.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in.';
  END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;
REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- ---------- Share a pet ----------
CREATE OR REPLACE FUNCTION public.share_pet(p_pet_id UUID, p_email TEXT, p_role TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pets WHERE id = p_pet_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Only the owner can share this pet.';
  END IF;
  IF p_role NOT IN ('caretaker', 'vet') THEN
    RAISE EXCEPTION 'Role must be caretaker or vet.';
  END IF;
  SELECT id INTO target FROM public.profiles WHERE lower(email) = lower(trim(p_email));
  IF target IS NULL THEN
    RAISE EXCEPTION 'No miji account uses that email yet. Ask them to sign in to miji once first.';
  END IF;
  IF target = auth.uid() THEN
    RAISE EXCEPTION 'You already own this pet.';
  END IF;
  INSERT INTO public.pet_members (pet_id, user_id, role)
  VALUES (p_pet_id, target, p_role)
  ON CONFLICT (pet_id, user_id) DO UPDATE SET role = EXCLUDED.role;
END;
$$;
REVOKE ALL ON FUNCTION public.share_pet(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.share_pet(UUID, TEXT, TEXT) TO authenticated;

-- The owner can remove anyone; a member can remove themselves (leave the pet).
CREATE OR REPLACE FUNCTION public.remove_pet_member(p_pet_id UUID, p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in.';
  END IF;
  IF NOT (
    EXISTS (SELECT 1 FROM public.pets WHERE id = p_pet_id AND owner_id = auth.uid())
    OR p_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Only the owner can remove someone from this pet.';
  END IF;
  DELETE FROM public.pet_members WHERE pet_id = p_pet_id AND user_id = p_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.remove_pet_member(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_pet_member(UUID, UUID) TO authenticated;

-- Owner plus members of a pet, with names and emails (profiles are otherwise private to each user).
CREATE OR REPLACE FUNCTION public.list_pet_members(p_pet_id UUID)
RETURNS TABLE (member_id UUID, member_email TEXT, member_name TEXT, member_role TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_pet_access(p_pet_id) THEN
    RAISE EXCEPTION 'No access to this pet.';
  END IF;
  RETURN QUERY
    SELECT o.id, o.email, o.full_name, 'owner'::TEXT
    FROM public.pets t JOIN public.profiles o ON o.id = t.owner_id
    WHERE t.id = p_pet_id
    UNION ALL
    SELECT u.id, u.email, u.full_name, m.role
    FROM public.pet_members m JOIN public.profiles u ON u.id = m.user_id
    WHERE m.pet_id = p_pet_id;
END;
$$;
REVOKE ALL ON FUNCTION public.list_pet_members(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_pet_members(UUID) TO authenticated;
