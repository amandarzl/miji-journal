-- 007: new appointments cannot start in the past. Edits and status changes are not affected,
-- so old appointments can still be completed, cancelled, restored or have their other details edited.
-- A one-minute grace avoids rejecting a time picked at the very edge of "now". Safe to re-run.
CREATE OR REPLACE FUNCTION public.reject_past_appointment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.start_time < NOW() - INTERVAL '1 minute' THEN
    RAISE EXCEPTION 'Appointments cannot start in the past.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS appointments_no_past_insert ON public.appointments;
CREATE TRIGGER appointments_no_past_insert
  BEFORE INSERT ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.reject_past_appointment();
