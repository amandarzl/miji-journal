export type PetKind = "dog" | "cat" | "other";

export const KIND_OPTIONS: { key: PetKind; label: string }[] = [
  { key: "dog", label: "Dog" },
  { key: "cat", label: "Cat" },
  { key: "other", label: "Other" },
];

/** Species used to be free text, so older pets may say "Puppy" or "Kitten". */
export function kindOf(species: string): PetKind {
  const s = species.trim().toLowerCase();
  if (/\b(dogs?|pupp(y|ies)|canine)\b/.test(s)) return "dog";
  if (/\b(cats?|kittens?|feline)\b/.test(s)) return "cat";
  return "other";
}
