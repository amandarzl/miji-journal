import { Router } from "express";
import { CalendarController } from "../controllers/calendar.controller";
import { requireAuth } from "../middlewares/auth.middleware";

const router = Router();
const calendarController = new CalendarController();

// POST /api/calendar/sync
router.post("/sync", requireAuth, calendarController.syncAppointment);

export default router;
