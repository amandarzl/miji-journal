import { Request, Response } from "express";
import { CalendarService } from "../services/calendar.service";

const calendarService = new CalendarService();

export class CalendarController {
  public syncAppointment = async (
    req: Request,
    res: Response,
  ): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ error: "Unauthorized user context" });
        return;
      }

      const {
        appointmentId,
        petId,
        title,
        description,
        startTime,
        endTime,
        googleAccessToken,
      } = req.body;

      if (
        !appointmentId ||
        !petId ||
        !title ||
        !startTime ||
        !endTime ||
        !googleAccessToken
      ) {
        res.status(400).json({
          error:
            "Missing required fields: appointmentId, petId, title, startTime, endTime, googleAccessToken",
        });
        return;
      }

      const result = await calendarService.syncAppointmentToGoogle(userId, {
        appointmentId,
        petId,
        title,
        description,
        startTime,
        endTime,
        googleAccessToken,
      });

      res.status(200).json({
        message: "Appointment successfully synced to Google Calendar",
        data: result,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Internal server error";
      res.status(500).json({ error: message });
    }
  };
}
