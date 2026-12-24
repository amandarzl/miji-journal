import { formatWeight, type WeightUnit } from "@/src/features/settings/logic";
export type RabiesStatus = "vaccinated" | "not_vaccinated" | "unknown";
export const RABIES_OPTIONS: { key: RabiesStatus; label: string }[] = [
  { key: "vaccinated", label: "Vaccinated" },
  { key: "not_vaccinated", label: "Not vaccinated" },
  { key: "unknown", label: "Unknown" },
];

/** Error message for a last-vaccinated date, or null when blank or valid (YYYY-MM-DD, a real day, not in the future). */
export function validateRabiesDate(raw: string, today: Date = new Date()): string | null {
  const t = raw.trim();
  if (!t) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  if (!m || !d || d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) {
    return "Vaccination date must look like 2026-03-12.";
  }
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
  return d.getTime() > end.getTime() ? "Vaccination date can’t be in the future." : null;
}

/** "Vaccinated (12 Mar 2026)", "Not vaccinated", "Unknown"; null when nothing is recorded. */
export function rabiesLabel(status: string | null | undefined, date: string | null | undefined): string | null {
  const base = RABIES_OPTIONS.find((o) => o.key === status)?.label ?? null;
  const when = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;
  if (!base && !when) return null;
  return base ? (when ? `${base} (${when})` : base) : `Last vaccinated ${when}`;
}

export type Gender = "male" | "female";
export const GENDER_OPTIONS: { key: Gender; label: string; pronouns: string }[] = [
  { key: "male", label: "Male", pronouns: "He/Him" },
  { key: "female", label: "Female", pronouns: "She/Her" },
];

/** The line under the name on the passport: "He/Him · Persian". Uses the species when there is no breed, and leaves out a gender that is not recorded. */
export function passportSubtitle(pet: { gender?: string | null; breed: string | null; species: string }): string {
  const pronouns = GENDER_OPTIONS.find((o) => o.key === pet.gender)?.pronouns;
  return [pronouns, pet.breed || pet.species].filter(Boolean).join(" · ");
}

type PetDetails = {
  species: string;
  breed: string | null;
  date_of_birth: string | null;
  weight_kg: number | null;
  diet: string | null;
  vet_name: string | null;
  insurance: string | null;
  rabies_status: string | null;
  rabies_date: string | null;
  temperament: string | null;
  medical_notes: string | null;
};

/** The facts a clinic or groomer may ask for, as labelled rows. Only filled-in fields. */
export function petDetailRows(pet: PetDetails, now: Date = new Date(), weightUnit: WeightUnit = "kg"): { label: string; value: string }[] {
  const rows: { label: string; value: string | null | undefined }[] = [
    { label: "Species", value: pet.species },
    { label: "Breed", value: pet.breed },
    { label: "Age", value: ageLabel(pet.date_of_birth, now) },
    { label: "Weight", value: pet.weight_kg != null ? formatWeight(pet.weight_kg, weightUnit) : null },
    { label: "Rabies", value: rabiesLabel(pet.rabies_status, pet.rabies_date) },
    { label: "Temperament", value: pet.temperament },
    { label: "Diet", value: pet.diet },
    { label: "Regular vet", value: pet.vet_name },
    { label: "Insurance", value: pet.insurance },
    { label: "Medical notes", value: pet.medical_notes },
  ];
  return rows.filter((r): r is { label: string; value: string } => Boolean(r.value?.trim())).map((r) => ({ label: r.label, value: r.value.trim() }));
}

/** "4 years", "1 year", "5 months", "Under 1 month". null when there is no (valid, past) birthday. */
export function ageLabel(dateOfBirth: string | null | undefined, now: Date = new Date()): string | null {
  if (!dateOfBirth) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  let months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - mo);
  if (now.getDate() < d) months -= 1;
  if (months < 0) return null;
  if (months >= 12) {
    const years = Math.floor(months / 12);
    return `${years} ${years === 1 ? "year" : "years"}`;
  }
  if (months >= 1) return `${months} ${months === 1 ? "month" : "months"}`;
  return "Under 1 month";
}

/** "Playful, nervous at the vet" -> ["Playful", "Nervous at the vet"]. The temperament field is free text; commas, semicolons and new lines separate traits. */
export function traitsFrom(temperament: string | null | undefined): string[] {
  const parts = (temperament ?? "").split(/[,;\n]/).map((t) => t.trim()).filter(Boolean);
  return [...new Set(parts.map((t) => t.charAt(0).toUpperCase() + t.slice(1)))];
}
