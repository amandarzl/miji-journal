import { Router } from "express";
import { sync } from "../controllers/calendar.controller";
import { requireAuth } from "../middlewares/auth.middleware";

const router = Router();

// POST /api/calendar/sync
router.post("/sync", requireAuth, sync);

export default router;
