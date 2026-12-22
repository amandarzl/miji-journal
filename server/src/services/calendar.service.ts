import { google } from "googleapis";
import { supabaseAdmin } from "../config/supabase";

interface SyncAppointmentDTO {
  appointmentId: string;
  petId: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  googleAccessToken: string;
}

export class CalendarService {
  public async syncAppointmentToGoogle(
    userId: string,
    dto: SyncAppointmentDTO,
  ) {
    try {
      const oAuth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
      );

      oAuth2Client.setCredentials({ access_token: dto.googleAccessToken });

      const calendar = google.calendar({ version: "v3", auth: oAuth2Client });

      const event = {
        summary: `[MiJi Journal] ${dto.title}`,
        description: dto.description,
        start: {
          dateTime: dto.startTime,
          timeZone: "UTC",
        },
        end: {
          dateTime: dto.endTime,
          timeZone: "UTC",
        },
      };

      const response = await calendar.events.insert({
        calendarId: "primary",
        requestBody: event,
      });

      const googleEventId = response.data.id;

      if (!googleEventId) {
        throw new Error("Failed to retrieve Google Event ID after insertion.");
      }

      const { data, error } = await supabaseAdmin
        .from("appointments")
        .update({ google_event_id: googleEventId })
        .eq("id", dto.appointmentId)
        .select()
        .single();

      if (error) {
        throw new Error(`Database update failed: ${error.message}`);
      }

      return {
        success: true,
        googleEventId,
        appointment: data,
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown calendar sync error";
      throw new Error(`CalendarService Error: ${errorMessage}`);
    }
  }
}
