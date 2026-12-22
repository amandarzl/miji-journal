import "dotenv/config"; // <-- Add this at the absolute top!
import express, { Application, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import calendarRouter from "./routes/calendar.route";

const app: Application = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use("/api/calendar", calendarRouter);

app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({ status: "OK", timestamp: new Date().toISOString() });
});

export default app;
