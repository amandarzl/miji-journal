-- 005_places_and_pet_details.sql
-- Appointments can point at a place (pet store / vet picked on the map);
-- pets get the "care details" shown on the profile. Safe to run more than once.

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS place_name TEXT,
  ADD COLUMN IF NOT EXISTS place_address TEXT,
  ADD COLUMN IF NOT EXISTS place_lat DOUBLE PRECISION CHECK (place_lat IS NULL OR place_lat BETWEEN -90 AND 90),
  ADD COLUMN IF NOT EXISTS place_lon DOUBLE PRECISION CHECK (place_lon IS NULL OR place_lon BETWEEN -180 AND 180);

ALTER TABLE public.pets
  ADD COLUMN IF NOT EXISTS diet TEXT,
  ADD COLUMN IF NOT EXISTS vet_name TEXT,
  ADD COLUMN IF NOT EXISTS insurance TEXT;
