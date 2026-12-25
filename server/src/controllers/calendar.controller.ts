import { Request, Response } from "express";
import { CalendarError, syncAppointment } from "../services/calendar.service";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST /api/calendar/sync with { appointmentId, googleAccessToken }. */
export async function sync(req: Request, res: Response): Promise<void> {
  const { appointmentId, googleAccessToken } = req.body ?? {};
  if (typeof appointmentId !== "string" || !UUID.test(appointmentId) || typeof googleAccessToken !== "string" || !googleAccessToken) {
    res.status(400).json({ error: "appointmentId and googleAccessToken are required." });
    return;
  }
  try {
    const googleEventId = await syncAppointment(req.token!, appointmentId.toLowerCase(), googleAccessToken);
    res.status(200).json({ googleEventId });
  } catch (error) {
    if (error instanceof CalendarError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    console.error("Calendar sync failed:", error instanceof Error ? error.message : error);
    res.status(500).json({ error: "The calendar server had a problem. Try again." });
  }
}
