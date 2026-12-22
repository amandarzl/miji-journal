// Pure helpers for units and clock format. Weights are always STORED in kg; units only change how they are shown/typed.
export type WeightUnit = "kg" | "lb";
export type TimeFormat = "12h" | "24h";

export const KG_PER_LB = 0.45359237;

export const kgToLb = (kg: number): number => kg / KG_PER_LB;
export const lbToKg = (lb: number): number => lb * KG_PER_LB;

const trim = (n: number, digits: number): string => String(Number(n.toFixed(digits)));

/** "4.5 kg" / "9.9 lb". */
export function formatWeight(kg: number, unit: WeightUnit): string {
  return unit === "lb" ? `${trim(kgToLb(kg), 1)} lb` : `${trim(kg, 2)} kg`;
}

/** Text for the weight input box, in the chosen unit. "" when there is no weight. */
export function weightInputValue(kg: number | null | undefined, unit: WeightUnit): string {
  if (kg == null) return "";
  return unit === "lb" ? trim(kgToLb(kg), 1) : trim(kg, 2);
}

/**
 * Typed weight (in the chosen unit) -> kg for saving (2 decimals, matches NUMERIC(5,2)).
 * "" -> null (no weight); anything not a number in range -> undefined (invalid). Max 200 kg.
 */
export function parseWeightInput(raw: string, unit: WeightUnit): number | null | undefined {
  const t = raw.trim();
  if (!t) return null;
  const n = Number(t.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const kg = Number((unit === "lb" ? lbToKg(n) : n).toFixed(2));
  return kg > 0 && kg <= 200 ? kg : undefined;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "09:05" (24h) or "9:05 AM" (12h). Built by hand so it never depends on the device's Intl support. */
export function formatClock(d: Date, format: TimeFormat): string {
  const h = d.getHours();
  const m = pad(d.getMinutes());
  return format === "24h" ? `${pad(h)}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** Same, from an ISO timestamp string. */
export const formatClockIso = (iso: string, format: TimeFormat): string => formatClock(new Date(iso), format);

/** Default-reminder choices (minutes before; null = none). */
export const REMINDER_OPTIONS: { key: string; minutes: number | null; label: string }[] = [
  { key: "15", minutes: 15, label: "15 min" },
  { key: "60", minutes: 60, label: "1 hour" },
  { key: "1440", minutes: 1440, label: "1 day" },
  { key: "none", minutes: null, label: "None" },
];

export const reminderKey = (minutes: number | null): string => REMINDER_OPTIONS.find((o) => o.minutes === minutes)?.key ?? "60";
