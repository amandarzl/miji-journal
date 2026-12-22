-- 009: details a clinic or groomer usually asks for.
--   appointments.notes     : what the visit is for (symptoms, questions)
--   pets.rabies_status/date: rabies vaccination status and last-vaccinated date
--   pets.temperament       : e.g. nervous, bites, friendly with other dogs
-- Safe to re-run.
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_notes_length;
ALTER TABLE public.appointments ADD CONSTRAINT appointments_notes_length CHECK (notes IS NULL OR char_length(notes) <= 1000);

ALTER TABLE public.pets ADD COLUMN IF NOT EXISTS rabies_status TEXT;
ALTER TABLE public.pets DROP CONSTRAINT IF EXISTS pets_rabies_status_check;
ALTER TABLE public.pets ADD CONSTRAINT pets_rabies_status_check CHECK (rabies_status IS NULL OR rabies_status IN ('vaccinated', 'not_vaccinated', 'unknown'));
ALTER TABLE public.pets ADD COLUMN IF NOT EXISTS rabies_date DATE;
ALTER TABLE public.pets ADD COLUMN IF NOT EXISTS temperament TEXT;
ALTER TABLE public.pets DROP CONSTRAINT IF EXISTS pets_temperament_length;
ALTER TABLE public.pets ADD CONSTRAINT pets_temperament_length CHECK (temperament IS NULL OR char_length(temperament) <= 200);
