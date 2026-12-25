import { google } from "googleapis";
import { clientFor } from "../config/supabase";

export class CalendarError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: "google", // "google": the app should ask for Google permission again
  ) {
    super(message);
  }
}

/** Put one appointment in the person's main Google Calendar, or update it if it is already there. */
export async function syncAppointment(userToken: string, appointmentId: string, googleAccessToken: string): Promise<string> {
  const supabase = clientFor(userToken);
  // Read it as the person asking: row-level security hides other people's appointments.
  const { data: appointment, error } = await supabase
    .from("appointments")
    .select("title, notes, start_time, end_time, place_name, place_address, pets(name)")
    .eq("id", appointmentId)
    .maybeSingle();
  if (error) throw new Error(`Database read failed: ${error.message}`);
  if (!appointment) throw new CalendarError("That appointment was not found.", 404);

  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: googleAccessToken });
  const calendar = google.calendar({ version: "v3", auth });

  // The event id comes from the appointment id, so adding twice never makes two events.
  const eventId = appointmentId.replace(/-/g, "");
  const pet = [appointment.pets].flat()[0]?.name;
  const event = {
    summary: `[MiJi Journal] ${appointment.title}${pet ? ` · ${pet}` : ""}`,
    description: appointment.notes ?? "",
    location: [appointment.place_name, appointment.place_address].filter(Boolean).join(", "),
    start: { dateTime: appointment.start_time },
    end: { dateTime: appointment.end_time },
    status: "confirmed", // brings it back if it was deleted in Google Calendar
  };

  try {
    try {
      await calendar.events.insert({ calendarId: "primary", requestBody: { ...event, id: eventId } });
    } catch (e) {
      if (statusOf(e) !== 409) throw e; // 409: it is already there
      await calendar.events.update({ calendarId: "primary", eventId, requestBody: event });
    }
  } catch (e) {
    const status = statusOf(e);
    if (status === 401) throw new CalendarError("Google permission expired. Try again.", 401, "google");
    if (status === 403) throw new CalendarError(`Google refused: ${e instanceof Error ? e.message : "not allowed"}`, 403, "google");
    throw e;
  }

  const saved = await supabase.from("appointments").update({ google_event_id: eventId }).eq("id", appointmentId);
  if (saved.error) throw new Error(`Database update failed: ${saved.error.message}`);
  return eventId;
}

const statusOf = (e: unknown) => Number((e as { code?: unknown; status?: unknown })?.status ?? (e as { code?: unknown })?.code);
