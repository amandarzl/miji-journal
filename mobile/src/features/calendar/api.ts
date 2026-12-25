import { supabase } from "@/src/lib/supabase";

import type { Appointment } from "./logic";

/** The saved subset of a place (what the appointment row stores). */
export type PlaceFields = {
  name: string;
  address: string;
  lat: number;
  lon: number;
  phone?: string | null;
  website?: string | null;
};

export async function fetchAppointments(petId: string): Promise<Appointment[]> {
  const { data, error } = await supabase
    .from("appointments")
    .select("id, pet_id, title, start_time, end_time, status, reminder_minutes, place_name, place_address, place_lat, place_lon, place_phone, place_website, notes")
    .eq("pet_id", petId)
    .order("start_time");
  if (error) throw new Error(error.message);
  return (data ?? []) as Appointment[];
}

export async function addAppointment(input: {
  petId: string;
  title: string;
  start: Date;
  durationMinutes: number;
  reminderMinutes: number | null;
  place?: PlaceFields | null;
  notes?: string | null;
}): Promise<string | null> {
  const end = new Date(input.start.getTime() + input.durationMinutes * 60_000);
  const { error } = await supabase.from("appointments").insert({
    pet_id: input.petId,
    title: input.title.trim(),
    start_time: input.start.toISOString(),
    end_time: end.toISOString(),
    reminder_minutes: input.reminderMinutes,
    place_name: input.place?.name ?? null,
    place_address: input.place?.address || null,
    place_lat: input.place?.lat ?? null,
    place_lon: input.place?.lon ?? null,
    place_phone: input.place?.phone ?? null,
    place_website: input.place?.website ?? null,
    notes: input.notes?.trim() || null,
  });
  return error ? error.message : null;
}

const COLUMNS =
  "id, pet_id, title, start_time, end_time, status, reminder_minutes, place_name, place_address, place_lat, place_lon, place_phone, place_website, notes, google_event_id";

export async function fetchAppointment(id: string): Promise<Appointment | null> {
  const { data, error } = await supabase.from("appointments").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Appointment | null) ?? null;
}

/** Update the editable fields. Passing place: null clears the place. Status is left alone. */
export async function updateAppointment(
  id: string,
  input: { title: string; start: Date; durationMinutes: number; reminderMinutes: number | null; place: PlaceFields | null; notes?: string | null },
): Promise<string | null> {
  const end = new Date(input.start.getTime() + input.durationMinutes * 60_000);
  const { error } = await supabase
    .from("appointments")
    .update({
      title: input.title.trim(),
      start_time: input.start.toISOString(),
      end_time: end.toISOString(),
      reminder_minutes: input.reminderMinutes,
      place_name: input.place?.name ?? null,
      place_address: input.place?.address || null,
      place_lat: input.place?.lat ?? null,
      place_lon: input.place?.lon ?? null,
      place_phone: input.place?.phone ?? null,
      place_website: input.place?.website ?? null,
      notes: input.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  return error ? error.message : null;
}

/** Every upcoming scheduled appointment the user can see, across all their pets (row-level security does the filtering). */
export async function fetchUpcomingAppointments(): Promise<Appointment[]> {
  const { data, error } = await supabase
    .from("appointments")
    .select(COLUMNS)
    .eq("status", "scheduled")
    .gte("start_time", new Date().toISOString())
    .order("start_time")
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Appointment[];
}

/** Permanently delete. Row-level security only lets the pet’s owner do this. */
export async function deleteAppointment(id: string): Promise<string | null> {
  const { data, error } = await supabase.from("appointments").delete().eq("id", id).select("id");
  if (error) return error.message;
  // RLS hides rows you may not delete instead of raising an error, so an empty result means "not allowed / not found".
  return data && data.length > 0 ? null : "Could not delete this appointment. Only the pet’s owner can delete it.";
}

export async function setAppointmentStatus(id: string, status: Appointment["status"]): Promise<string | null> {
  const { error } = await supabase
    .from("appointments")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  return error ? error.message : null;
}
