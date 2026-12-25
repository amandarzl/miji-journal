import { formatWeight, parseWeightInput, type WeightUnit } from "@/src/features/settings/logic";
// Pure care-tracking logic (no React, no network). Ported from the Figma Make prototype and fixed:
// real dates, computed streak, validation shared with the UI.

export type CareCategory = "walk" | "meal" | "sleep" | "health" | "weight";

export const CARE_CATEGORIES: { key: CareCategory; label: string }[] = [
  { key: "walk", label: "Walk" },
  { key: "meal", label: "Meal" },
  { key: "sleep", label: "Sleep" },
  { key: "health", label: "Health" },
  { key: "weight", label: "Weight" },
];

/** Categories that count toward a daily goal. */
export type GoalKey = "activity" | "meals" | "sleep";
export type Goals = { activity: number; meals: number; sleep: number };
export type Totals = Goals;

export const GOAL_FOR_CATEGORY: Partial<Record<CareCategory, GoalKey>> = {
  walk: "activity",
  meal: "meals",
  sleep: "sleep",
};

export type CareLog = {
  id: string;
  pet_id: string;
  category: string;
  amount: number | null;
  notes: string | null;
  logged_at: string; // ISO timestamp
};

export const DEFAULT_GOALS: Goals = { activity: 30, meals: 2, sleep: 600 };

/** Local calendar day key, YYYY-MM-DD. */
export function dateKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return [h ? `${h} h` : "", m || !h ? `${m} min` : ""].filter(Boolean).join(" ");
}

export function amountLabel(category: CareCategory | string, amount: number | null, weightUnit: WeightUnit = "kg"): string {
  if (amount == null) return "";
  if (category === "meal") return `${amount} ${amount === 1 ? "meal" : "meals"}`;
  if (category === "weight") return formatWeight(amount, weightUnit);
  return duration(amount);
}

export type AmountCheck = { ok: true; amount: number | null } | { ok: false; error: string };

/** Validate the raw amount a user typed for a category. Health needs none; others are required. */
export function validateAmount(category: CareCategory, raw: string, weightUnit: WeightUnit = "kg"): AmountCheck {
  if (category === "health") return { ok: true, amount: null };
  // Sleep and walks come from the Hours + Minutes boxes as a TOTAL number of minutes.
  if (category === "sleep" || category === "walk") {
    const minutes = Number(raw.trim());
    return Number.isInteger(minutes) && raw.trim() !== "" && minutes >= 1 && minutes <= 1440
      ? { ok: true, amount: minutes }
      : { ok: false, error: category === "sleep" ? "Enter how long they slept (at least 1 minute, up to 24 hours)." : "Enter how long the walk was (at least 1 minute, up to 24 hours)." };
  }
  // Weight is typed in the user's unit and stored as kg.
  if (category === "weight") {
    const kg = parseWeightInput(raw, weightUnit);
    return kg != null
      ? { ok: true, amount: kg }
      : { ok: false, error: weightUnit === "lb" ? "Weight must be between 0 and 440 lb." : "Weight must be between 0 and 200 kg." };
  }
  const value = Number(raw.trim().replace(",", "."));
  if (raw.trim() === "" || !Number.isFinite(value)) return { ok: false, error: "Enter a number." };
  if (category === "meal") {
    return Number.isInteger(value) && value >= 1 && value <= 99
      ? { ok: true, amount: value }
      : { ok: false, error: "Meals must be a whole number from 1 to 99." };
  }
  return { ok: false, error: "Unknown category." };
}

/** Sum today's goal-relevant amounts. */
export function totalsForDay(logs: CareLog[], day: string): Totals {
  const totals: Totals = { activity: 0, meals: 0, sleep: 0 };
  for (const log of logs) {
    if (dateKey(new Date(log.logged_at)) !== day) continue;
    const goal = GOAL_FOR_CATEGORY[log.category as CareCategory];
    if (goal) totals[goal] += log.amount ?? 0;
  }
  return totals;
}

export function goalsMet(totals: Totals, goals: Goals): number {
  return (Object.keys(goals) as GoalKey[]).filter((k) => goals[k] > 0 && totals[k] >= goals[k]).length;
}

/**
 * Current streak = consecutive local days with at least one log, ending today.
 * If today has no log yet the streak is still alive when yesterday has one.
 */
export function streak(logs: { logged_at: string }[], now: Date = new Date()): number {
  const days = new Set(logs.map((l) => dateKey(new Date(l.logged_at))));
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(dateKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

export type DayGroup<T = CareLog> = { day: string; label: string; logs: T[] };

/** Group logs by local day, newest day first, newest log first within a day. */
export function groupByDay<T extends { logged_at: string }>(logs: T[], now: Date = new Date()): DayGroup<T>[] {
  const sorted = [...logs].sort((a, b) => +new Date(b.logged_at) - +new Date(a.logged_at));
  const groups = new Map<string, T[]>();
  for (const log of sorted) {
    const key = dateKey(new Date(log.logged_at));
    groups.set(key, [...(groups.get(key) ?? []), log]);
  }
  const today = dateKey(now);
  const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterday = dateKey(yesterdayDate);
  return [...groups].map(([day, items]) => ({
    day,
    label:
      day === today
        ? "Today"
        : day === yesterday
          ? "Yesterday"
          : new Date(`${day}T12:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }),
    logs: items,
  }));
}

export type WeekDot = { day: string; label: string; done: boolean; isToday: boolean };

/** The last 7 local days, oldest first, each marked done when that day has at least one log. */
export function weekDots(logs: CareLog[], now: Date = new Date()): WeekDot[] {
  const days = new Set(logs.map((l) => dateKey(new Date(l.logged_at))));
  const dots: WeekDot[] = [];
  for (let back = 6; back >= 0; back--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    dots.push({
      day: dateKey(d),
      label: d.toLocaleDateString(undefined, { weekday: "narrow" }),
      done: days.has(dateKey(d)),
      isToday: back === 0,
    });
  }
  return dots;
}

/**
 * The longest run of logged days ever, and whether the current run has just beaten the old best.
 * A first-ever streak is not a "new" record, since there is nothing to beat yet.
 */
export function streakRecord(logs: { logged_at: string }[], now: Date = new Date()): { longest: number; isNew: boolean } {
  const days = [...new Set(logs.map((l) => dateKey(new Date(l.logged_at))))].sort();
  const runs: number[] = [];
  let next = "";
  for (const day of days) {
    if (day === next) runs[runs.length - 1]++;
    else runs.push(1);
    const [y, m, d] = day.split("-").map(Number);
    next = dateKey(new Date(y, m - 1, d + 1));
  }
  const longest = Math.max(0, ...runs);
  const current = streak(logs, now);
  // While a run is alive it is the last one, so everything before it is the old best.
  const before = Math.max(0, ...runs.slice(0, -1));
  return { longest, isNew: before > 0 && current > before };
}
