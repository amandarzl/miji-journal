-- 002_appointment_reminders.sql
-- Minutes before an appointment to remind the user. NULL = no reminder.
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS reminder_minutes INT DEFAULT 60
  CHECK (reminder_minutes IS NULL OR reminder_minutes BETWEEN 0 AND 10080);
