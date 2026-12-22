import { dateKey, duration } from "@/src/features/care/logic";
import { googleMapsUrl } from "@/src/features/places/logic";

export type Appointment = {
  id: string;
  pet_id: string;
  title: string;
  start_time: string;
  end_time: string;
  status: "scheduled" | "completed" | "cancelled";
  /** Minutes before start to notify; null = no reminder. */
  reminder_minutes: number | null;
  place_name: string | null;
  place_address: string | null;
  place_lat: number | null;
  place_lon: number | null;
  place_phone: string | null;
  place_website: string | null;
  notes: string | null;
};

/** Parse "YYYY-MM-DD" + "HH:MM" as LOCAL time. Returns null for anything invalid (incl. 2026-02-31). */
export function parseLocalDateTime(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) return null;
  const [y, mo, day, h, mi] = [+d[1], +d[2], +d[3], +t[1], +t[2]];
  const result = new Date(y, mo - 1, day, h, mi);
  const valid =
    result.getFullYear() === y && result.getMonth() === mo - 1 && result.getDate() === day && h < 24 && mi < 60;
  return valid ? result : null;
}

export function appointmentsOn(items: Appointment[], day: string): Appointment[] {
  return items
    .filter((a) => dateKey(new Date(a.start_time)) === day)
    .sort((a, b) => +new Date(a.start_time) - +new Date(b.start_time));
}

export function daysInMonthGrid(year: number, month: number): (number | null)[] {
  const lead = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
}

export const MAX_SCHEDULED_REMINDERS = 50; // iOS keeps at most 64 pending local notifications

/** When the reminder should fire, or null if there is none or that moment has already passed. */
export function reminderDate(a: Pick<Appointment, "start_time" | "reminder_minutes" | "status">, now: Date = new Date()): Date | null {
  if (a.status !== "scheduled" || a.reminder_minutes == null) return null;
  const fireAt = new Date(new Date(a.start_time).getTime() - a.reminder_minutes * 60_000);
  return fireAt.getTime() > now.getTime() ? fireAt : null;
}

/** Parse the "remind me" field: blank or 0 => none. Returns undefined when invalid. */
export function parseReminderMinutes(raw: string): number | null | undefined {
  const t = raw.trim();
  if (t === "" || t === "0") return null;
  const n = Number(t);
  return Number.isInteger(n) && n > 0 && n <= 10080 ? n : undefined;
}

/** The next scheduled appointment that has not started yet. */
export function nextAppointment(items: Appointment[], now: Date = new Date()): Appointment | null {
  return (
    items
      .filter((a) => a.status === "scheduled" && new Date(a.start_time).getTime() > now.getTime())
      .sort((a, b) => +new Date(a.start_time) - +new Date(b.start_time))[0] ?? null
  );
}

/** All scheduled appointments that have not started yet, soonest first (up to `limit`). */
export function upcomingAppointments(items: Appointment[], now: Date = new Date(), limit: number = 20): Appointment[] {
  return items
    .filter((a) => a.status === "scheduled" && new Date(a.start_time).getTime() > now.getTime())
    .sort((a, b) => +new Date(a.start_time) - +new Date(b.start_time))
    .slice(0, limit);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Local "YYYY-MM-DD" for the edit form. */
export const toDateInput = (iso: string): string => dateKey(new Date(iso));

/** Local 24h "HH:MM" for the edit form. */
export const toTimeInput = (iso: string): string => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const durationMinutes = (a: Pick<Appointment, "start_time" | "end_time">): number =>
  Math.max(0, Math.round((new Date(a.end_time).getTime() - new Date(a.start_time).getTime()) / 60_000));

export const reminderLabel = (minutes: number | null): string =>
  minutes === null ? "No reminder" : minutes === 0 ? "At the start time" : `${duration(minutes)} before`;

export const statusLabel = (status: Appointment["status"]): string =>
  status === "scheduled" ? "Scheduled" : status === "completed" ? "Completed" : "Cancelled";

/** Identifier of the local notification for one appointment. */
export const reminderIdentifier = (appointmentId: string): string => `appt-${appointmentId}`;

/** Scheduled miji reminders (identifier "appt-…") that are not in `keep`. Other notifications are never touched. */
export const staleReminderIds = (scheduledIds: string[], keep: Set<string>): string[] =>
  scheduledIds.filter((id) => id.startsWith("appt-") && !keep.has(id));

/** One honest line about whether this phone will remind the user. */
export function reminderStatus(
  a: Pick<Appointment, "start_time" | "reminder_minutes" | "status">,
  notificationsAllowed: boolean,
  now: Date = new Date(),
): string {
  if (a.status !== "scheduled") return "No reminder: this appointment is not scheduled.";
  if (a.reminder_minutes === null) return "No reminder set.";
  const fireAt = reminderDate(a, now);
  if (!fireAt) return "The reminder time has already passed.";
  if (!notificationsAllowed) return "Notifications are off for miji. Turn them on in Settings to get this reminder.";
  const when = fireAt.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return `Reminder set for ${when} (on this phone only).`;
}

/** Plain-text summary the user can send to family or paste into a message. */
export function shareText(a: Appointment, petName: string | undefined, petLines: string[] = [], locale?: string): string {
  const start = new Date(a.start_time);
  const end = new Date(a.end_time);
  const day = start.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const time = (d: Date) => d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const lines = [`${a.title}${petName ? ` for ${petName}` : ""}`, `${day}, ${time(start)} – ${time(end)}`];
  if (a.place_name) lines.push(`At ${a.place_name}${a.place_address ? `, ${a.place_address}` : ""}`);
  if (a.place_lat != null && a.place_lon != null) lines.push(googleMapsUrl({ lat: a.place_lat, lon: a.place_lon }));
  if (a.place_phone) lines.push(`Phone: ${a.place_phone}`);
  if (a.notes?.trim()) lines.push(`Notes: ${a.notes.trim()}`);
  if (petLines.length > 0) lines.push("", `${petName ?? "Pet"}'s details:`, ...petLines);
  return lines.join("\n");
}

const icsEscape = (t: string): string => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsStamp = (d: Date): string => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); // 20260102T093000Z

/** Lines longer than 75 characters must be folded (RFC 5545). Uses 70 to leave room for multi-byte characters. */
const icsFold = (line: string): string => {
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += 70) parts.push(line.slice(i, i + 70));
  return parts.join("\r\n ");
};

/** A calendar file (.ics) for one appointment, with an alarm at the reminder time. Times are UTC so every calendar agrees. */
export function buildIcs(a: Appointment, petName: string | undefined, now: Date = new Date()): string {
  const summary = `${a.title}${petName ? ` · ${petName}` : ""}`;
  const where = [a.place_name, a.place_address].filter(Boolean).join(", ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//miji//appointments//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${a.id}@miji`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(new Date(a.start_time))}`,
    `DTEND:${icsStamp(new Date(a.end_time))}`,
    `SUMMARY:${icsEscape(summary)}`,
  ];
  if (where) lines.push(`LOCATION:${icsEscape(where)}`);
  const description = [a.notes?.trim(), a.place_phone ? `Phone: ${a.place_phone}` : ""].filter(Boolean).join("\n");
  if (description) lines.push(`DESCRIPTION:${icsEscape(description)}`);
  if (a.reminder_minutes !== null) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(summary)}`, `TRIGGER:-PT${a.reminder_minutes}M`, "END:VALARM");
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}
