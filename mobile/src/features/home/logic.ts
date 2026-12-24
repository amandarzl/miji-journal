import type { Appointment } from "@/src/features/calendar/logic";
import type { WeightUnit } from "@/src/features/settings/logic";
import { CARE_CATEGORIES, amountLabel, dateKey, type CareCategory, type CareLog } from "@/src/features/care/logic";

export function greetingFor(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** "Maya Santos" -> "Maya". Empty when we have no name, so the caller can drop the comma. */
export function firstName(full: string | null | undefined): string {
  return (full ?? "").trim().split(/\s+/)[0] ?? "";
}

export const greetingLine = (hour: number, name: string | null | undefined): string => {
  const first = firstName(name);
  return first ? `${greetingFor(hour)}, ${first}` : greetingFor(hour);
};

export type TimelineEntry = { id: string; at: string; title: string; detail: string; kind: "log" | "appointment"; /** Set for logs of a known kind. */ category?: CareCategory; done: boolean };

/** Today's care logs and appointments for one pet, earliest first. Cancelled appointments are left out. */
export function todayTimeline(logs: CareLog[], appointments: Appointment[], now: Date = new Date(), weightUnit: WeightUnit = "kg"): TimelineEntry[] {
  const today = dateKey(now);
  const entries: TimelineEntry[] = [];
  for (const log of logs) {
    if (dateKey(new Date(log.logged_at)) !== today) continue;
    const known = CARE_CATEGORIES.find((c) => c.key === log.category);
    entries.push({
      id: `log-${log.id}`,
      at: log.logged_at,
      title: known?.label ?? log.category,
      detail: [amountLabel(log.category, log.amount, weightUnit), log.notes].filter(Boolean).join(" · "),
      kind: "log",
      category: known?.key,
      done: true,
    });
  }
  for (const a of appointments) {
    if (a.status === "cancelled" || dateKey(new Date(a.start_time)) !== today) continue;
    entries.push({
      id: `appt-${a.id}`,
      at: a.start_time,
      title: a.title,
      detail: a.place_name ?? "",
      kind: "appointment",
      done: a.status === "completed",
    });
  }
  return entries.sort((x, y) => +new Date(x.at) - +new Date(y.at));
}
