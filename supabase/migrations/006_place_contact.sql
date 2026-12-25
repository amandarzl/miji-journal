-- 006: store the clinic/store phone and website with an appointment so the user can call to book.
-- Safe to re-run.
alter table public.appointments add column if not exists place_phone text;
alter table public.appointments add column if not exists place_website text;

notify pgrst, 'reload schema';
